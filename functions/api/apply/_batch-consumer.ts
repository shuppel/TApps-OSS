/**
 * Apply Batch Queue Consumer - Cloudflare Worker
 *
 * Processes messages from `apply-batch-queue`.
 * Runs AI evaluations and portal scans pulled from D1.
 *
 * wrangler.toml consumer entry:
 *   [[queues.consumers]]
 *   queue = "apply-batch-queue"
 *   max_batch_size = 5
 *   max_batch_timeout = 30
 *   max_retries = 3
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import puppeteer from '@cloudflare/puppeteer';
import { createLogger } from '../../lib/logger';
import { generateCompletion } from '../../../lib/ai/provider';
import { resolveModelForFeature } from '../../../lib/ai/model-registry';
import { runApplyAgent } from './agent/browser-agent';
import { buildApplicationProfile } from './agent/profile-mapper';

const log = createLogger('Apply:BatchConsumer');

// ============================================================================
// ENVIRONMENT
// ============================================================================

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  AUTH_DB: any;
  BILLING_DB: any;
  APPLY_BATCH_QUEUE: { send: (msg: unknown) => Promise<void> };
  BROWSER?: Parameters<typeof puppeteer.launch>[0]; // Cloudflare Browser Rendering binding
  SERP_API_KEY?: string;
}

// ============================================================================
// MESSAGE SHAPE
// ============================================================================

interface BatchQueueMessage {
  batchId: string;
  userId: string;
  type: 'scan' | 'evaluate' | 'generate_resume' | 'generate_cover_letter' | 'auto_apply';
  config: {
    targetIds?: string[];
    jobIds?: string[];
    archetype?: string;
    quickMode?: boolean;
  };
  items: BatchItem[];
  resumed?: boolean;
}

// Single auto-apply message (not a batch)
interface AutoApplyMessage {
  type: 'auto_apply';
  applicationId: string;
  jobId: string;
  userId: string;
  batchId: string | null;
}

// Bulk apply message (from /api/apply/bulk-apply)
interface BulkApplyMessage {
  type: 'bulk_apply';
  batchId: string;
  userId: string;
  applications: {
    applicationId: string;
    jobId: string;
    includeCoverLetter: boolean;
  }[];
  pricing: {
    totalCost: number;
    freeApplications: number;
    actualJobCount?: number;
  };
}

interface BatchItem {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';
  input: { id: string; archetype?: string; quickMode?: boolean };
  output?: Record<string, unknown>;
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

// ============================================================================
// CLOUDFLARE QUEUE HANDLER
// ============================================================================

export default {
  async queue(
    batch: MessageBatch<BatchQueueMessage | AutoApplyMessage | BulkApplyMessage>,
    env: Env
  ): Promise<void> {
    const aiAvailable = !!env.FIREWORKS_API_KEY;

    for (const message of batch.messages) {
      const msg = message.body;

      // ── Route: single auto-apply message ──────────────────────────────────
      if (msg.type === 'auto_apply' && 'applicationId' in msg) {
        try {
          await processAutoApplyMessage(msg as AutoApplyMessage, env, aiAvailable);
          message.ack();
        } catch (err) {
          log.error('Auto-apply fatal error', {
            applicationId: (msg as AutoApplyMessage).applicationId,
            err,
          });
          message.retry();
        }
        continue;
      }

      // ── Route: bulk apply message ─────────────────────────────────────────
      if (msg.type === 'bulk_apply') {
        try {
          await processBulkApplyMessage(msg as BulkApplyMessage, env, aiAvailable);
          message.ack();
        } catch (err) {
          log.error('Bulk apply fatal error', {
            batchId: (msg as BulkApplyMessage).batchId,
            err,
          });
          message.retry();
        }
        continue;
      }

      // ── Route: batch job ──────────────────────────────────────────────────
      const { batchId, userId, type, config } = msg as BatchQueueMessage;

      log.info('Processing batch', { batchId, type, userId });

      try {
        // Mark as processing (only if currently queued/paused)
        await env.BILLING_DB.prepare(
          `UPDATE apply_batches
           SET status = 'processing', started_at = COALESCE(started_at, ?), updated_at = ?
           WHERE id = ? AND status IN ('queued', 'paused')`
        )
          .bind(Date.now(), Date.now(), batchId)
          .run();

        // Load current items + checkpoint from D1
        const row = await env.BILLING_DB.prepare(
          `SELECT items, checkpoint, status FROM apply_batches WHERE id = ?`
        )
          .bind(batchId)
          .first();

        if (!row) {
          log.warn('Batch row not found', { batchId });
          message.ack();
          continue;
        }

        const dbItems: BatchItem[] = JSON.parse(row.items as string);
        const checkpoint = row.checkpoint ? JSON.parse(row.checkpoint as string) : null;
        const resumeFrom: number = checkpoint?.lastProcessedIndex ?? 0;

        let creditsUsedThisRun = 0;

        for (let i = resumeFrom; i < dbItems.length; i++) {
          const item = dbItems[i];

          if (item.status === 'completed' || item.status === 'failed') continue;

          // Check for pause/cancel mid-run
          const liveStatus = await env.BILLING_DB.prepare(
            `SELECT status FROM apply_batches WHERE id = ?`
          )
            .bind(batchId)
            .first();

          if (liveStatus?.status === 'paused' || liveStatus?.status === 'failed') {
            log.info('Batch paused/cancelled mid-run, checkpointing', { batchId, index: i });
            await saveCheckpoint(env, batchId, i, dbItems);
            message.ack();
            return;
          }

          // Mark item processing
          dbItems[i] = { ...item, status: 'processing', startedAt: new Date().toISOString() };
          await flushItems(env, batchId, dbItems, Math.round((i / dbItems.length) * 100));

          try {
            const result = await processItem(type, item, config, env, aiAvailable, userId);
            dbItems[i] = {
              ...dbItems[i],
              status: 'completed',
              output: result,
              completedAt: new Date().toISOString(),
            };
            creditsUsedThisRun += getCreditCost(type, config.quickMode);
          } catch (itemErr) {
            const errMsg = itemErr instanceof Error ? itemErr.message : 'Unknown error';
            log.error('Item failed', { batchId, itemId: item.id, errMsg });
            dbItems[i] = {
              ...dbItems[i],
              status: 'failed',
              error: errMsg,
              completedAt: new Date().toISOString(),
            };
          }

          // Flush after every item
          const progress = Math.round(((i + 1) / dbItems.length) * 100);
          await env.BILLING_DB.prepare(
            `UPDATE apply_batches
             SET items = ?, progress = ?, credits_used = credits_used + ?, updated_at = ?
             WHERE id = ?`
          )
            .bind(JSON.stringify(dbItems), progress, creditsUsedThisRun, Date.now(), batchId)
            .run();
          creditsUsedThisRun = 0;
        }

        // Mark complete
        const allFailed = dbItems.every((it) => it.status === 'failed');
        const finalStatus = allFailed ? 'failed' : 'completed';
        await env.BILLING_DB.prepare(
          `UPDATE apply_batches
           SET status = ?, progress = 100, completed_at = ?, updated_at = ?, checkpoint = NULL
           WHERE id = ?`
        )
          .bind(finalStatus, Date.now(), Date.now(), batchId)
          .run();

        log.info('Batch finished', { batchId, finalStatus });
        message.ack();
      } catch (fatalErr) {
        log.error('Fatal error processing batch', { batchId, fatalErr });
        message.retry();
      }
    }
  },
};

// ============================================================================
// ITEM DISPATCH
// ============================================================================

async function processItem(
  type: string,
  item: BatchItem,
  config: BatchQueueMessage['config'],
  env: Env,
  aiAvailable: boolean,
  userId: string
): Promise<Record<string, unknown>> {
  switch (type) {
    case 'evaluate':
      return processEvaluationItem(item, config, env, aiAvailable, userId);
    case 'scan':
      return processScanItem(item, env, userId);
    case 'auto_apply':
      return processAutoApplyBatchItem(item, env, aiAvailable, userId);
    case 'generate_resume':
    case 'generate_cover_letter':
      return { status: 'skipped', reason: 'Not yet implemented in consumer' };
    default:
      throw new Error(`Unknown batch type: ${type}`);
  }
}

// ============================================================================
// AUTO APPLY — single application message (from /api/apply/auto-apply)
// ============================================================================

async function processAutoApplyMessage(
  msg: AutoApplyMessage,
  env: Env,
  aiAvailable: boolean
): Promise<void> {
  const { applicationId, jobId, userId } = msg;

  if (!aiAvailable) throw new Error('AI service not configured');
  if (!env.BROWSER) throw new Error('BROWSER binding not configured');

  const now = Date.now();

  // Mark application as in_progress
  await env.BILLING_DB.prepare(
    `UPDATE apply_applications SET status = 'in_progress', started_at = ? WHERE id = ?`
  )
    .bind(now, applicationId)
    .run();

  try {
    // Load job
    const job = await env.BILLING_DB.prepare(
      `SELECT * FROM apply_jobs WHERE id = ? AND user_id = ?`
    )
      .bind(jobId, userId)
      .first();

    if (!job) throw new Error(`Job ${jobId} not found`);

    // Load master resume + pipeline profile
    const rawProfile = await loadUserProfileForApply(env, userId, job);

    // Generate cover letter
    const coverLetter = await generateCoverLetterForApply(env, rawProfile, job);
    rawProfile.coverLetter = coverLetter;

    // Build ApplicationProfile
    const profile = buildApplicationProfile(rawProfile);

    // Generate ATS-optimized resume PDF bytes
    const resumePdfBuffer = await generateResumePDF(env, profile, job);

    // Run the browser agent
    log.info('Starting browser agent', { applicationId, url: job.job_url, company: job.company });

    const result = await runApplyAgent(
      job.job_url as string,
      profile,
      env,
      { BROWSER: env.BROWSER },
      {
        uploadResumeBuffer: resumePdfBuffer,
        maxSteps: 10,
      }
    );

    // Persist result
    const completedAt = Date.now();
    await env.BILLING_DB.prepare(
      `UPDATE apply_applications
       SET status = ?,
           form_fields_detected = ?,
           form_fields_filled = ?,
           steps_total = ?,
           steps_completed = ?,
           confirmation_url = ?,
           confirmation_text = ?,
           cover_letter = ?,
           answers = ?,
           error_message = ?,
           fail_reason = ?,
           completed_at = ?
       WHERE id = ?`
    )
      .bind(
        result.status === 'submitted' ? 'submitted' : result.status,
        result.fieldsDetected,
        result.fieldsFilled,
        result.stepsTotal,
        result.stepsCompleted,
        result.confirmationUrl ?? null,
        result.confirmationText ?? null,
        coverLetter ?? null,
        result.answers ? JSON.stringify(result.answers) : null,
        result.errorMessage ?? null,
        result.status === 'captcha_required'
          ? 'captcha'
          : result.status === 'bot_detected'
            ? 'bot_detected'
            : result.status === 'failed'
              ? 'form_error'
              : null,
        completedAt,
        applicationId
      )
      .run();

    // Mark job as applied in apply_jobs
    if (result.status === 'submitted') {
      await env.BILLING_DB.prepare(
        `UPDATE apply_jobs SET added_to_pipeline = 1 WHERE id = ? AND user_id = ?`
      )
        .bind(jobId, userId)
        .run();
    }

    log.info('Auto-apply completed', {
      applicationId,
      status: result.status,
      fieldsDetected: result.fieldsDetected,
      fieldsFilled: result.fieldsFilled,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    log.error('Auto-apply failed', { applicationId, err });

    await env.BILLING_DB.prepare(
      `UPDATE apply_applications
       SET status = 'failed', error_message = ?, fail_reason = 'form_error', completed_at = ?
       WHERE id = ?`
    )
      .bind(message, Date.now(), applicationId)
      .run();

    throw err; // re-throw so queue retries
  }
}

// ── Batch item wrapper ─────────────────────────────────────────────────────

async function processAutoApplyBatchItem(
  item: BatchItem,
  env: Env,
  aiAvailable: boolean,
  userId: string
): Promise<Record<string, unknown>> {
  const jobId = item.input.id;

  // Reuse single-apply logic by constructing a synthetic message
  const msg: AutoApplyMessage = {
    type: 'auto_apply',
    applicationId: crypto.randomUUID(),
    jobId,
    userId,
    batchId: null,
  };

  // Insert application record
  const now = Date.now();
  await env.BILLING_DB.prepare(
    `INSERT OR IGNORE INTO apply_applications
     (id, user_id, job_id, job_title, company, application_url, status, attempt_number, queued_at, created_at)
     SELECT ?, ?, id, title, company, job_url, 'queued', 1, ?, ?
     FROM apply_jobs WHERE id = ? AND user_id = ?`
  )
    .bind(msg.applicationId, userId, now, now, jobId, userId)
    .run();

  await processAutoApplyMessage(msg, env, aiAvailable);

  return { applicationId: msg.applicationId, jobId, status: 'submitted' };
}

// ============================================================================
// BULK APPLY — process multiple applications with refunds + Prospect creation
// ============================================================================

async function processBulkApplyMessage(
  msg: BulkApplyMessage,
  env: Env,
  aiAvailable: boolean
): Promise<void> {
  const { batchId, userId, applications, pricing } = msg;
  const results = { success: 0, failed: 0, refunded: 0, retried: 0 };
  const failedApps: { applicationId: string; jobId: string; error: string; retryable: boolean }[] =
    [];
  const startTime = Date.now();

  log.info('Starting bulk apply batch', { batchId, totalJobs: applications.length, userId });

  // Verify batch is still in queued/processing state
  const batchCheck = await env.BILLING_DB.prepare(`SELECT status FROM apply_batches WHERE id = ?`)
    .bind(batchId)
    .first();

  if (!batchCheck) {
    log.error('Batch not found', { batchId });
    throw new Error(`Batch ${batchId} not found`);
  }

  if (batchCheck.status === 'cancelled') {
    log.info('Batch was cancelled, aborting', { batchId });
    return;
  }

  if (batchCheck.status === 'completed') {
    log.info('Batch already completed, skipping', { batchId });
    return;
  }

  // Update batch status to processing
  await env.BILLING_DB.prepare(
    `UPDATE apply_batches SET status = 'processing', started_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(Date.now(), Date.now(), batchId)
    .run();

  // Process each application sequentially (to avoid browser conflicts)
  for (let i = 0; i < applications.length; i++) {
    const app = applications[i];
    const progress = Math.round(((i + 1) / applications.length) * 100);

    // Check for cancellation mid-batch
    const liveStatus = await env.BILLING_DB.prepare(`SELECT status FROM apply_batches WHERE id = ?`)
      .bind(batchId)
      .first();

    if (liveStatus?.status === 'cancelled') {
      log.info('Batch cancelled mid-processing', {
        batchId,
        processed: i,
        total: applications.length,
      });

      // Mark remaining as skipped
      for (let j = i; j < applications.length; j++) {
        await env.BILLING_DB.prepare(
          `UPDATE apply_applications SET status = 'skipped', error_message = 'Batch cancelled', completed_at = ? WHERE id = ?`
        )
          .bind(Date.now(), applications[j].applicationId)
          .run();
      }
      break;
    }

    log.info('Processing bulk application', {
      batchId,
      applicationId: app.applicationId,
      progress: `${i + 1}/${applications.length}`,
    });

    let attemptCount = 0;
    const maxAttempts = 2; // Retry once for retryable errors
    let success = false;

    while (attemptCount < maxAttempts && !success) {
      attemptCount++;

      try {
        // Update application status to processing
        await env.BILLING_DB.prepare(
          `UPDATE apply_applications SET status = 'in_progress', started_at = ? WHERE id = ?`
        )
          .bind(Date.now(), app.applicationId)
          .run();

        // Check if AI service is available
        if (!aiAvailable) {
          throw new Error('AI service unavailable - non-retryable');
        }

        // Construct auto-apply message
        const autoApplyMsg: AutoApplyMessage = {
          type: 'auto_apply',
          applicationId: app.applicationId,
          jobId: app.jobId,
          userId,
          batchId,
        };

        // Process the application with timeout
        const processPromise = processAutoApplyMessage(autoApplyMsg, env, aiAvailable);
        const timeoutPromise = new Promise(
          (_, reject) =>
            setTimeout(() => reject(new Error('Application timeout - retryable')), 120000) // 2 min timeout
        );

        await Promise.race([processPromise, timeoutPromise]);

        // Create Prospect entry on success
        await createProspectEntry(env, userId, app.applicationId);

        results.success++;
        success = true;

        log.info('Application succeeded', { batchId, applicationId: app.applicationId });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        const isRetryable =
          errorMsg.includes('timeout') ||
          errorMsg.includes('network') ||
          errorMsg.includes('rate limit') ||
          errorMsg.includes('503');

        log.warn('Application attempt failed', {
          batchId,
          applicationId: app.applicationId,
          attempt: attemptCount,
          error: errorMsg,
          isRetryable,
        });

        if (isRetryable && attemptCount < maxAttempts) {
          results.retried++;
          log.info('Retrying application', { batchId, applicationId: app.applicationId });
          await new Promise((r) => setTimeout(r, 5000)); // Wait 5s before retry
          continue;
        }

        // Final failure
        const failReason = errorMsg.includes('captcha')
          ? 'captcha'
          : errorMsg.includes('bot')
            ? 'bot_detected'
            : errorMsg.includes('timeout')
              ? 'timeout'
              : 'form_error';

        await env.BILLING_DB.prepare(
          `UPDATE apply_applications
           SET status = 'failed', error_message = ?, fail_reason = ?, completed_at = ?
           WHERE id = ?`
        )
          .bind(errorMsg, failReason, Date.now(), app.applicationId)
          .run();

        failedApps.push({
          applicationId: app.applicationId,
          jobId: app.jobId,
          error: errorMsg,
          retryable: isRetryable,
        });
        results.failed++;
      }
    }

    // Update batch progress
    await env.BILLING_DB.prepare(
      `UPDATE apply_batches SET progress = ?, updated_at = ? WHERE id = ?`
    )
      .bind(progress, Date.now(), batchId)
      .run();

    // Delay between applications to avoid rate limiting
    if (i < applications.length - 1) {
      await new Promise((r) => setTimeout(r, 3000)); // 3s delay
    }
  }

  // Calculate refunds for failed applications
  const actualJobCount = pricing.actualJobCount || applications.length;
  const costPerJob = pricing.totalCost / actualJobCount;
  const refundAmount = Math.round(results.failed * costPerJob);

  if (refundAmount > 0) {
    log.info('Processing refunds for failed applications', {
      batchId,
      failedCount: results.failed,
      refundAmount,
    });

    try {
      await refundTokens(env, userId, refundAmount, batchId);
      results.refunded = refundAmount;
    } catch (refundErr) {
      log.error('Failed to process refund', { batchId, refundAmount, error: refundErr });
      // Continue - we'll handle refunds manually
    }
  }

  const duration = Date.now() - startTime;
  const finalStatus = results.success > 0 ? 'completed' : 'failed';

  // Mark batch as completed
  await env.BILLING_DB.prepare(
    `UPDATE apply_batches
     SET status = ?, progress = 100, credits_used = ?, completed_at = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(finalStatus, pricing.totalCost - refundAmount, Date.now(), Date.now(), batchId)
    .run();

  // Send completion notification
  try {
    await sendCompletionNotification(env, userId, batchId, results, failedApps);
  } catch (notifErr) {
    log.error('Failed to send notification', { batchId, error: notifErr });
    // Non-fatal
  }

  log.info('Bulk apply batch completed', {
    batchId,
    ...results,
    totalJobs: applications.length,
    duration,
    finalStatus,
  });
}

// ============================================================================
// EVALUATION ITEM — AI eval pulled from D1 apply_jobs
// ============================================================================

async function processEvaluationItem(
  item: BatchItem,
  config: BatchQueueMessage['config'],
  env: Env,
  aiAvailable: boolean,
  userId: string
): Promise<Record<string, unknown>> {
  if (!aiAvailable) throw new Error('AI service not configured');

  const jobId = item.input.id;
  const isQuick = item.input.quickMode ?? config.quickMode ?? false;

  // Load job from D1
  const jobRow = await env.BILLING_DB.prepare(
    `SELECT * FROM apply_jobs WHERE id = ? AND user_id = ?`
  )
    .bind(jobId, userId)
    .first();

  if (!jobRow) throw new Error(`Job ${jobId} not found for user ${userId}`);

  const jobDescription = jobRow.job_description_text as string;
  if (!jobDescription) throw new Error(`Job ${jobId} has no description text — cannot evaluate`);

  // Load user's master resume from D1 (synced from frontend via tenure sync)
  const masterResume = await loadMasterResume(env, userId);

  const resumeLines = formatResumeLines(masterResume);

  // Run blocks A + B (always)
  const blockA = await runBlockA(env, jobRow.title as string, jobRow.company as string, jobDescription);
  const blockB = await runBlockB(env, jobDescription, masterResume, resumeLines);
  const fitScore = calcFitScore(blockB);

  if (isQuick) {
    const rec = getRecommendation(fitScore, blockA);
    const evalId = crypto.randomUUID();
    await persistEval(env, {
      id: evalId,
      userId,
      jobId,
      jobTitle: jobRow.title as string,
      company: jobRow.company as string,
      jobDescriptionText: jobDescription,
      roleSummary: blockA,
      cvMatch: blockB,
      fitScore,
      recommendation: rec,
      aiConfidence: calcConfidence(blockA, blockB),
      isQuickMode: true,
      tokensUsed: blockA.tokens + blockB.tokens,
    });
    return { evaluationId: evalId, fitScore, recommendation: rec, mode: 'quick' };
  }

  // Full eval — blocks C-F
  const [blockC, blockD, blockE, blockF] = await Promise.all([
    runBlockC(env, jobRow.title as string, jobRow.company as string, jobDescription, blockA),
    runBlockD(
      env,
      jobRow.title as string,
      jobRow.company as string,
      blockA.levelEstimate,
      jobRow.location as string | undefined
    ),
    runBlockE(env, jobRow.title as string, jobRow.company as string, jobDescription, masterResume, blockB),
    runBlockF(env, jobRow.title as string, jobRow.company as string, jobDescription, masterResume, blockA, blockB),
  ]);

  const rec = getRecommendation(fitScore, blockA);
  const evalId = crypto.randomUUID();
  const totalTokens =
    blockA.tokens + blockB.tokens + blockC.tokens + blockD.tokens + blockE.tokens + blockF.tokens;

  await persistEval(env, {
    id: evalId,
    userId,
    jobId,
    jobTitle: jobRow.title as string,
    company: jobRow.company as string,
    jobDescriptionText: jobDescription,
    roleSummary: blockA,
    cvMatch: blockB,
    levelStrategy: blockC.block,
    compResearch: blockD.block,
    personalization: blockE.block,
    interviewPrep: blockF.block,
    fitScore,
    recommendation: rec,
    aiConfidence: calcConfidence(blockA, blockB),
    isQuickMode: false,
    tokensUsed: totalTokens,
  });

  return {
    evaluationId: evalId,
    fitScore,
    recommendation: rec,
    mode: 'full',
    tokensUsed: totalTokens,
  };
}

// ============================================================================
// SCAN ITEM — re-scan a target using ATS API (no token cost in batch)
// ============================================================================

async function processScanItem(
  item: BatchItem,
  env: Env,
  userId: string
): Promise<Record<string, unknown>> {
  const targetId = item.input.id;

  // Load target config from apply_jobs dedupe data (simplified — in prod
  // this would pull from an apply_scan_targets table)
  log.info('Batch scan item', { targetId, userId });

  // Return stub — full implementation wires to scan.ts source functions
  return { targetId, status: 'scan_queued', message: 'Scan stub — wire to scan sources' };
}

// ============================================================================
// CLAUDE BLOCK RUNNERS (shared with evaluate.ts logic, inlined for Worker isolation)
// ============================================================================

interface BlockAResult {
  block: 'A';
  title: string;
  company: string;
  levelEstimate: string;
  teamSize?: string;
  keyResponsibilities: string[];
  redFlags: string[];
  greenFlags: string[];
  tokens: number;
}
interface BlockBResult {
  block: 'B';
  overallScore: number;
  strongMatches: {
    requirement: string;
    resumeLine: string;
    lineNumber: number;
    confidence: number;
  }[];
  gaps: {
    requirement: string;
    severity: 'critical' | 'important' | 'minor';
    mitigationStrategy?: string;
  }[];
  transferableSkills: string[];
  tokens: number;
}
interface BlockResult {
  block: unknown;
  tokens: number;
}

async function runBlockA(
  env: Env,
  jobTitle: string,
  company: string,
  jd: string
): Promise<BlockAResult> {
  const prompt = `Analyze this job posting and return ONLY valid JSON:
JOB: ${jobTitle} at ${company}
${jd.slice(0, 2000)}

Return:
{"block":"A","title":"${jobTitle}","company":"${company}","levelEstimate":"Mid","teamSize":null,
"keyResponsibilities":["..."],"redFlags":["..."],"greenFlags":["..."]}`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      maxTokens: 700,
    },
    env
  );
  const text = res.content || '{}';
  const parsed = safeJson(text, {});
  return {
    block: 'A',
    title: parsed.title || jobTitle,
    company: parsed.company || company,
    levelEstimate: parsed.levelEstimate || 'Mid',
    teamSize: parsed.teamSize || undefined,
    keyResponsibilities: parsed.keyResponsibilities || [],
    redFlags: parsed.redFlags || [],
    greenFlags: parsed.greenFlags || [],
    tokens: (res.usage?.inputTokens ?? 0) + (res.usage?.outputTokens ?? 0),
  };
}

async function runBlockB(
  env: Env,
  jd: string,
  resume: MasterResumeForEval,
  resumeLines: string[]
): Promise<BlockBResult> {
  const prompt = `Compare this JD to the resume and return ONLY valid JSON.
JD: ${jd.slice(0, 1500)}
RESUME (numbered lines):
${resumeLines.slice(0, 40).join('\n')}

Return:
{"block":"B","overallScore":70,"strongMatches":[{"requirement":"...","resumeLine":"...","lineNumber":1,"confidence":0.9}],
"gaps":[{"requirement":"...","severity":"important","mitigationStrategy":"..."}],"transferableSkills":["..."]}`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      maxTokens: 1000,
    },
    env
  );
  const text = res.content || '{}';
  const parsed = safeJson(text, {
    overallScore: 50,
    strongMatches: [],
    gaps: [],
    transferableSkills: [],
  });
  return {
    block: 'B',
    overallScore: clamp(parsed.overallScore ?? 50, 0, 100),
    strongMatches: (parsed.strongMatches || []).map((m: any) => ({
      requirement: m.requirement || '',
      resumeLine: m.resumeLine || '',
      lineNumber: m.lineNumber || 1,
      confidence: clamp(m.confidence ?? 0.5, 0, 1),
    })),
    gaps: (parsed.gaps || []).map((g: any) => ({
      requirement: g.requirement || '',
      severity: (['critical', 'important', 'minor'].includes(g.severity)
        ? g.severity
        : 'minor') as any,
      mitigationStrategy: g.mitigationStrategy,
    })),
    transferableSkills: parsed.transferableSkills || resume.skills.slice(0, 5),
    tokens: (res.usage?.inputTokens ?? 0) + (res.usage?.outputTokens ?? 0),
  };
}

async function runBlockC(
  env: Env,
  jobTitle: string,
  company: string,
  jd: string,
  blockA: BlockAResult
): Promise<BlockResult> {
  const prompt = `You are a career strategist. Analyze leveling for ${jobTitle} at ${company} (${blockA.levelEstimate} level).
Return ONLY valid JSON:
{"block":"C","targetLevel":"Senior","currentLevelEstimate":"Mid","levelJustification":"...","negotiationLevers":["..."],"levelingAdvice":"...","titleVariants":["..."]}`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      maxTokens: 600,
    },
    env
  );
  const text = res.content || '{}';
  return {
    block: safeJson(text, { block: 'C' }),
    tokens: (res.usage?.inputTokens ?? 0) + (res.usage?.outputTokens ?? 0),
  };
}

async function runBlockD(
  env: Env,
  jobTitle: string,
  company: string,
  levelEstimate: string,
  location?: string
): Promise<BlockResult> {
  const prompt = `Estimate compensation for ${jobTitle} at ${company}, level: ${levelEstimate}, location: ${location || 'US'}.
Return ONLY valid JSON:
{"block":"D","baseSalaryRange":{"low":120000,"mid":150000,"high":180000},"totalCompRange":{"low":140000,"mid":180000,"high":230000},
"currency":"USD","sources":[{"name":"levels.fyi","dataPoint":"P50 $150k"}],"marketPosition":"at",
"negotiationRange":{"floor":140000,"target":160000,"stretch":185000}}`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      maxTokens: 500,
    },
    env
  );
  const text = res.content || '{}';
  return {
    block: safeJson(text, { block: 'D' }),
    tokens: (res.usage?.inputTokens ?? 0) + (res.usage?.outputTokens ?? 0),
  };
}

async function runBlockE(
  env: Env,
  jobTitle: string,
  company: string,
  jd: string,
  resume: MasterResumeForEval,
  blockB: BlockBResult
): Promise<BlockResult> {
  const matchedSkills = blockB.strongMatches
    .slice(0, 5)
    .map((m) => m.requirement)
    .join(', ');
  const prompt = `Personalization recommendations for ${jobTitle} at ${company}.
Top matched skills: ${matchedSkills}
JD snippet: ${jd.slice(0, 600)}
Return ONLY valid JSON:
{"block":"E","companyIntel":{"recentNews":["..."],"techStack":["..."],"culture":"...","growthStage":"scaleup"},
"tailoringRecommendations":{"summaryHook":"...","keywordsToEmphasize":["..."],"experiencesToHighlight":["..."],"toneSuggestion":"professional"},
"connectionOpportunities":{"linkedInSearch":"...","potentialReferrers":["..."]}}`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      maxTokens: 700,
    },
    env
  );
  const text = res.content || '{}';
  return {
    block: safeJson(text, { block: 'E' }),
    tokens: (res.usage?.inputTokens ?? 0) + (res.usage?.outputTokens ?? 0),
  };
}

async function runBlockF(
  env: Env,
  jobTitle: string,
  company: string,
  jd: string,
  resume: MasterResumeForEval,
  blockA: BlockAResult,
  blockB: BlockBResult
): Promise<BlockResult> {
  const expSummary = resume.experiences
    .slice(0, 2)
    .map((e) => `${e.title} at ${e.company}: ${e.bullets.slice(0, 2).join('; ')}`)
    .join('\n');
  const prompt = `Interview prep for ${jobTitle} at ${company}.
Key responsibilities: ${blockA.keyResponsibilities.slice(0, 3).join(', ')}
Candidate experience: ${expSummary}
Return ONLY valid JSON:
{"block":"F","starStories":[{"situation":"...","task":"...","action":"...","result":"...","relevantTo":["..."]}],
"reflectionPrompts":["..."],"likelyQuestions":[{"question":"...","category":"behavioral","suggestedApproach":"..."}],
"questionsToAsk":["What does success look like in the first 90 days?"]}`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      maxTokens: 900,
    },
    env
  );
  const text = res.content || '{}';
  return {
    block: safeJson(text, { block: 'F' }),
    tokens: (res.usage?.inputTokens ?? 0) + (res.usage?.outputTokens ?? 0),
  };
}

// ============================================================================
// MASTER RESUME LOADER
// ============================================================================

interface MasterResumeForEval {
  summary?: string;
  experiences: {
    id: string;
    company: string;
    title: string;
    dates: string;
    bullets: string[];
    skills: string[];
  }[];
  education: { institution: string; degree: string; field?: string; graduationDate?: string }[];
  skills: string[];
  certifications?: string[];
}

async function loadMasterResume(env: Env, userId: string): Promise<MasterResumeForEval> {
  // Master resume is synced to D1 via tenure sync (sync/tenure/push endpoint)
  // Key stored in sync data: localStorage key `tenure_prepare_master_resume`
  try {
    const row = await env.BILLING_DB.prepare(
      `SELECT data FROM tenure_sync WHERE user_id = ? AND key = 'tenure_prepare_master_resume'`
    )
      .bind(userId)
      .first();

    if (row?.data) {
      const raw = JSON.parse(row.data as string);
      const sections = raw.parsedSections || {};
      return {
        summary: sections.summary,
        experiences: (sections.experience || []).map((e: any) => ({
          id: e.id || crypto.randomUUID(),
          company: e.company || '',
          title: e.title || '',
          dates: e.startDate
            ? `${new Date(e.startDate).getFullYear()} - ${e.endDate ? new Date(e.endDate).getFullYear() : 'Present'}`
            : '',
          bullets: e.bulletPoints || e.rawBullets || [],
          skills: e.skills || [],
        })),
        education: (sections.education || []).map((e: any) => ({
          institution: e.institution || '',
          degree: e.degree || '',
          field: e.field,
          graduationDate: e.graduationDate
            ? new Date(e.graduationDate).getFullYear().toString()
            : undefined,
        })),
        skills: sections.skills || [],
        certifications: sections.certifications || [],
      };
    }
  } catch (err) {
    log.warn('Could not load master resume from D1 sync, using empty', err);
  }

  // Fallback: empty resume (eval will still work, just less accurate)
  return { summary: undefined, experiences: [], education: [], skills: [] };
}

// ============================================================================
// D1 PERSISTENCE HELPERS
// ============================================================================

async function persistEval(
  env: Env,
  data: {
    id: string;
    userId: string;
    jobId: string;
    jobTitle: string;
    company: string;
    jobDescriptionText: string;
    roleSummary: unknown;
    cvMatch: unknown;
    levelStrategy?: unknown;
    compResearch?: unknown;
    personalization?: unknown;
    interviewPrep?: unknown;
    fitScore: number;
    recommendation: string;
    aiConfidence: number;
    isQuickMode: boolean;
    tokensUsed: number;
  }
): Promise<void> {
  const now = Date.now();
  await env.BILLING_DB.prepare(
    `INSERT OR REPLACE INTO apply_evaluations
     (id, user_id, job_id, job_title, company, job_description_text,
      role_summary, cv_match, level_strategy, comp_research,
      personalization, interview_prep,
      fit_score, recommendation, ai_confidence, is_quick_mode,
      tokens_used, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  )
    .bind(
      data.id,
      data.userId,
      data.jobId,
      data.jobTitle,
      data.company,
      data.jobDescriptionText,
      JSON.stringify(data.roleSummary),
      JSON.stringify(data.cvMatch),
      data.levelStrategy ? JSON.stringify(data.levelStrategy) : null,
      data.compResearch ? JSON.stringify(data.compResearch) : null,
      data.personalization ? JSON.stringify(data.personalization) : null,
      data.interviewPrep ? JSON.stringify(data.interviewPrep) : null,
      data.fitScore,
      data.recommendation,
      data.aiConfidence,
      data.isQuickMode ? 1 : 0,
      data.tokensUsed,
      now,
      now
    )
    .run();

  await env.BILLING_DB.prepare(
    `UPDATE apply_jobs SET evaluated = 1, evaluation_id = ? WHERE id = ? AND user_id = ?`
  )
    .bind(data.id, data.jobId, data.userId)
    .run();
}

async function flushItems(
  env: Env,
  batchId: string,
  items: BatchItem[],
  progress: number
): Promise<void> {
  await env.BILLING_DB.prepare(
    `UPDATE apply_batches SET items = ?, progress = ?, updated_at = ? WHERE id = ?`
  )
    .bind(JSON.stringify(items), progress, Date.now(), batchId)
    .run();
}

async function saveCheckpoint(
  env: Env,
  batchId: string,
  index: number,
  items: BatchItem[]
): Promise<void> {
  await env.BILLING_DB.prepare(
    `UPDATE apply_batches SET checkpoint = ?, items = ?, updated_at = ? WHERE id = ?`
  )
    .bind(
      JSON.stringify({ lastProcessedIndex: index, savedAt: Date.now() }),
      JSON.stringify(items),
      Date.now(),
      batchId
    )
    .run();
}

// ============================================================================
// SHARED UTILS
// ============================================================================

function formatResumeLines(resume: MasterResumeForEval): string[] {
  const lines: string[] = [];
  let n = 1;
  if (resume.summary) {
    lines.push(`${n++}: SUMMARY: ${resume.summary}`);
  }
  lines.push(`${n++}: SKILLS: ${resume.skills.join(', ')}`);
  for (const exp of resume.experiences) {
    lines.push(`${n++}: ${exp.title} at ${exp.company} (${exp.dates})`);
    for (const b of exp.bullets) {
      lines.push(`${n++}:   - ${b}`);
    }
  }
  for (const edu of resume.education) {
    lines.push(
      `${n++}: ${edu.degree} from ${edu.institution}${edu.field ? ' in ' + edu.field : ''}`
    );
  }
  return lines;
}

function calcFitScore(b: BlockBResult): number {
  let score = b.overallScore;
  score -= b.gaps.filter((g) => g.severity === 'critical').length * 15;
  score -= b.gaps.filter((g) => g.severity === 'important').length * 5;
  score += Math.min(b.strongMatches.filter((m) => m.confidence > 0.8).length * 2, 10);
  return clamp(Math.round(score), 0, 100);
}

function getRecommendation(
  score: number,
  blockA: BlockAResult
): 'strong_apply' | 'apply' | 'consider' | 'skip' {
  const rf = blockA.redFlags.length;
  if (score >= 80 && rf === 0) return 'strong_apply';
  if (score >= 60 && rf <= 1) return 'apply';
  if (score >= 40 && rf <= 2) return 'consider';
  return 'skip';
}

function calcConfidence(blockA: BlockAResult, blockB: BlockBResult): number {
  let c = 0.7;
  if (blockB.strongMatches.length >= 5) c += 0.1;
  if (blockA.keyResponsibilities.length >= 3) c += 0.1;
  if (blockB.gaps.length >= 5) c -= 0.1;
  return clamp(c, 0.5, 1);
}

function getCreditCost(type: string, quickMode?: boolean): number {
  if (type === 'scan') return 1;
  if (type === 'evaluate') return quickMode ? 1 : 3;
  if (type === 'generate_cover_letter') return 2;
  if (type === 'auto_apply') return 1; // cover letter + PDF + browser fill all included
  return 2;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function safeJson(text: string, fallback: Record<string, unknown>): any {
  try {
    const m = text.match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : fallback;
  } catch {
    return fallback;
  }
}

// ============================================================================
// AUTO-APPLY HELPERS
// ============================================================================

import type { RawProfile } from './agent/profile-mapper';

async function loadUserProfileForApply(env: Env, userId: string, job: any): Promise<RawProfile> {
  // Load master resume from D1 sync store
  const masterResume = await loadMasterResume(env, userId);

  // Load pipeline profile for contact info
  let pipelineProfile: any = null;
  try {
    const row = await env.BILLING_DB.prepare(
      `SELECT data FROM tenure_sync WHERE user_id = ? AND key = 'tenure_pipeline_profile'`
    )
      .bind(userId)
      .first();
    if (row?.data) pipelineProfile = JSON.parse(row.data as string);
  } catch {
    /* non-fatal */
  }

  return {
    fullName: pipelineProfile?.name ?? 'Applicant',
    email: pipelineProfile?.email ?? '',
    phone: pipelineProfile?.phone ?? '',
    city:
      pipelineProfile?.geolocation?.city ??
      pipelineProfile?.locationPreferences?.current?.city ??
      '',
    state:
      pipelineProfile?.geolocation?.state ??
      pipelineProfile?.locationPreferences?.current?.state ??
      '',
    country: 'United States',
    linkedIn: pipelineProfile?.linkedIn ?? '',
    portfolio: pipelineProfile?.portfolio ?? '',
    summary: masterResume.summary,
    experiences: masterResume.experiences.map((e) => ({
      title: e.title,
      company: e.company,
      startDate: e.dates.split(' - ')[0] ?? '',
      endDate: e.dates.includes('Present') ? undefined : e.dates.split(' - ')[1],
      bullets: e.bullets,
      skills: e.skills,
    })),
    education: masterResume.education.map((e) => ({
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      graduationYear: e.graduationDate,
    })),
    skills: masterResume.skills,
    certifications: masterResume.certifications,
    targetJobTitle: job.title as string,
    targetCompany: job.company as string,
    jobDescriptionText: (job.job_description_text as string) ?? '',
  };
}

async function generateCoverLetterForApply(
  env: Env,
  rawProfile: RawProfile,
  job: any
): Promise<string> {
  const recentExp = rawProfile.experiences
    .slice(0, 2)
    .map((e) => `${e.title} at ${e.company}: ${e.bullets.slice(0, 2).join('; ')}`)
    .join('\n');

  const prompt = `Write a cover letter for ${rawProfile.fullName} applying to ${job.title} at ${job.company}.

JD (excerpt): ${String(job.job_description_text ?? '').slice(0, 800)}
Experience: ${recentExp}
Skills: ${rawProfile.skills.slice(0, 6).join(', ')}

Rules: 3 paragraphs, max 300 words. Start with "Dear Hiring Team,". No fluff words.
Return ONLY the letter text.`;

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const res = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      maxTokens: 500,
    },
    env
  );

  return res.content?.trim() || '';
}

async function generateResumePDF(
  env: Env,
  profile: import('./agent/profile-mapper').ApplicationProfile,
  job: any
): Promise<ArrayBuffer> {
  // Call the ATS-PDF reframe logic via AI, then convert to a minimal PDF
  // For now, produce a simple text-based PDF using PDF byte encoding
  // In production, wire this to the /api/apply/ats-pdf endpoint response

  // Build plain-text resume (ATS-safe, no fancy formatting)
  const lines: string[] = [
    profile.fullName,
    [profile.email, profile.phoneFormatted, profile.address].filter(Boolean).join(' | '),
    profile.linkedIn ? `LinkedIn: ${profile.linkedIn}` : '',
    '',
    'SUMMARY',
    profile.professionalSummary,
    '',
    'EXPERIENCE',
    ...profile._rawExperiences.flatMap((e) => [
      `${e.title} — ${e.company} (${e.startDate} – ${e.endDate ?? 'Present'})`,
      ...e.bullets.map((b) => `• ${b}`),
      '',
    ]),
    'EDUCATION',
    `${profile.highestDegree}, ${profile.university} (${profile.graduationYear})`,
    '',
    'SKILLS',
    profile.skillsList,
  ].filter((l) => l !== undefined);

  const text = lines.join('\n');

  // Minimal valid PDF containing the resume as plain text
  const pdfBytes = buildMinimalTextPDF(text);
  return pdfBytes.buffer as ArrayBuffer;
}

function buildMinimalTextPDF(text: string): Uint8Array {
  // Minimal PDF structure — ATS parsers handle plain text PDFs well
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E\n]/g, '?');
  const lines = escaped.split('\n');

  let y = 750;
  const contentLines: string[] = [];
  for (const line of lines) {
    if (y < 50) {
      y = 750;
      contentLines.push('');
    } // rough page break
    contentLines.push(`BT /F1 11 Tf 50 ${y} Td (${line.slice(0, 100)}) Tj ET`);
    y -= 14;
  }

  const content = contentLines.join('\n');
  const bodyLen = content.length;

  const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>/Contents 4 0 R>>endobj
4 0 obj<</Length ${bodyLen}>>
stream
${content}
endstream
endobj
xref
0 5
0000000000 65535 f\r
trailer<</Size 5/Root 1 0 R>>
startxref
0
%%EOF`;

  const encoder = new TextEncoder();
  return encoder.encode(pdf);
}

// ============================================================================
// HELPER FUNCTIONS — Prospect, Refunds, Notifications
// ============================================================================

/**
 * Create a Prospect entry for a successfully applied job
 */
async function createProspectEntry(env: Env, userId: string, applicationId: string): Promise<void> {
  try {
    // Load application details
    const app = await env.BILLING_DB.prepare(
      `SELECT job_id, job_title, company, application_url, confirmation_url, confirmation_text
       FROM apply_applications
       WHERE id = ? AND user_id = ?`
    )
      .bind(applicationId, userId)
      .first();

    if (!app) {
      log.warn('Application not found for Prospect creation', { applicationId });
      return;
    }

    // Load job details for additional info
    const job = await env.BILLING_DB.prepare(
      `SELECT location, location_type, department, job_description_text
       FROM apply_jobs
       WHERE id = ? AND user_id = ?`
    )
      .bind(app.job_id, userId)
      .first();

    const prospectId = crypto.randomUUID();
    const now = Date.now();

    // Create Prospect entry
    await env.BILLING_DB.prepare(
      `INSERT INTO prospects (
        id, user_id, company_name, job_title, status,
        posting_url, applied_date, source, notes, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    )
      .bind(
        prospectId,
        userId,
        app.company ?? 'Unknown Company',
        app.job_title ?? 'Unknown Position',
        'applied', // Status: applied
        app.confirmation_url ?? app.application_url ?? '',
        now,
        'auto_apply', // Source
        `Auto-applied via Apply module. ${app.confirmation_text ? `Confirmation: ${app.confirmation_text}` : ''}`,
        now,
        now
      )
      .run();

    // Update application with prospect reference
    await env.BILLING_DB.prepare(`UPDATE apply_applications SET prospect_id = ? WHERE id = ?`)
      .bind(prospectId, applicationId)
      .run();

    log.info('Prospect entry created', { prospectId, applicationId, company: app.company });
  } catch (err) {
    log.error('Failed to create Prospect entry', { applicationId, err });
    // Non-fatal — don't fail the application
  }
}

/**
 * Refund tokens for failed applications
 */
async function refundTokens(
  env: Env,
  userId: string,
  amount: number,
  batchId: string
): Promise<void> {
  try {
    // Add refund record
    await env.BILLING_DB.prepare(
      `INSERT INTO credit_refunds (
        id, user_id, batch_id, amount, reason, created_at
      ) VALUES (?,?,?,?,?,?)`
    )
      .bind(crypto.randomUUID(), userId, batchId, amount, 'Failed application refund', Date.now())
      .run();

    // Add to user's bonus credits
    await env.BILLING_DB.prepare(
      `UPDATE user_credits
       SET bonus_credits = bonus_credits + ?, updated_at = ?
       WHERE user_id = ?`
    )
      .bind(amount, Date.now(), userId)
      .run();

    log.info('Tokens refunded', { userId, amount, batchId });
  } catch (err) {
    log.error('Failed to refund tokens', { userId, amount, batchId, err });
    // Log but don't fail — we'll handle manually
  }
}

/**
 * Send completion notification to user (email + in-app)
 */
async function sendCompletionNotification(
  env: Env,
  userId: string,
  batchId: string,
  results: { success: number; failed: number; refunded: number },
  failedApps: { applicationId: string; jobId: string; error: string }[]
): Promise<void> {
  try {
    // Load user email
    const user = await env.AUTH_DB.prepare(`SELECT email FROM users WHERE id = ?`)
      .bind(userId)
      .first();

    if (!user?.email) {
      log.warn('User email not found for notification', { userId });
      return;
    }

    // Create in-app notification
    const notificationId = crypto.randomUUID();
    const now = Date.now();

    await env.BILLING_DB.prepare(
      `INSERT INTO notifications (
        id, user_id, type, title, message, data, read, created_at
      ) VALUES (?,?,?,?,?,?,?,?)`
    )
      .bind(
        notificationId,
        userId,
        'bulk_apply_complete',
        'Applications Complete! 🎉',
        `${results.success} jobs applied successfully. ${results.failed} failed. ${results.refunded > 0 ? `${results.refunded} tokens refunded.` : ''}`,
        JSON.stringify({ batchId, ...results, failedApps }),
        0,
        now
      )
      .run();

    // Send email notification (via email service)
    // This would typically call your email service (SendGrid, Resend, etc.)
    log.info('Completion notification sent', {
      userId,
      email: user.email,
      batchId,
      ...results,
    });

    // Queue email for sending (if using a separate email queue)
    if (env.APPLY_BATCH_QUEUE) {
      await env.APPLY_BATCH_QUEUE.send({
        type: 'email_notification',
        to: user.email,
        subject: `Your ${results.success} job applications are complete! 🎉`,
        template: 'bulk_apply_complete',
        data: {
          successCount: results.success,
          failedCount: results.failed,
          refundedTokens: results.refunded,
          failedApps: failedApps.slice(0, 5), // First 5 failed
          viewUrl: `/tenure/apply?batch=${batchId}`,
        },
      });
    }
  } catch (err) {
    log.error('Failed to send completion notification', { userId, batchId, err });
    // Non-fatal
  }
}
