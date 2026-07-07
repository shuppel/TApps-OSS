/**
 * Job Evaluation API - Cloudflare Worker
 *
 * Performs 6-block job evaluations (A-F) using Fireworks AI.
 *
 * Blocks:
 * A - Role Summary: Job analysis, level estimate, red/green flags
 * B - CV Match: Resume comparison with line citations, gaps, match score
 * C - Level Strategy: Leveling advice, title variants, negotiation levers
 * D - Comp Research: Salary estimates based on market knowledge
 * E - Personalization: Tailoring recommendations, company intel
 * F - Interview Prep: STAR stories, likely questions, questions to ask
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature, getModel } from '../../lib/ai/model-registry';

const log = createLogger('Apply:Evaluate');

// ============================================================================
// TYPES
// ============================================================================

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: any; // D1Database
  BILLING_DB: any; // D1Database
}

// ============================================================================
// REQUEST SCHEMA
// ============================================================================

const ExperienceSchema = z.object({
  id: z.string(),
  company: z.string(),
  title: z.string(),
  dates: z.string(),
  bullets: z.array(z.string()),
  skills: z.array(z.string()).optional(),
});

const EducationSchema = z.object({
  institution: z.string(),
  degree: z.string(),
  field: z.string().optional(),
  graduationDate: z.string().optional(),
});

const MasterResumeSchema = z.object({
  summary: z.string().optional(),
  experiences: z.array(ExperienceSchema),
  education: z.array(EducationSchema),
  skills: z.array(z.string()),
  certifications: z.array(z.string()).optional(),
});

const EvaluationRequestSchema = z.object({
  jobId: z.string(),
  jobTitle: z.string(),
  company: z.string(),
  jobDescriptionText: z.string().min(50, 'Job description too short'),
  jobUrl: z.string().url().optional(),
  masterResume: MasterResumeSchema,
  quickMode: z.boolean().optional().default(false),
  targetLevel: z.string().optional(),
  location: z.string().optional(),
});

type EvaluationRequest = z.infer<typeof EvaluationRequestSchema>;
type MasterResume = z.infer<typeof MasterResumeSchema>;
type Experience = z.infer<typeof ExperienceSchema>;

// ============================================================================
// RESPONSE TYPES
// ============================================================================

interface RoleSummaryBlock {
  block: 'A';
  title: string;
  company: string;
  levelEstimate: string;
  teamSize?: string;
  keyResponsibilities: string[];
  redFlags: string[];
  greenFlags: string[];
}

interface CVMatchBlock {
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
}

interface LevelStrategyBlock {
  block: 'C';
  targetLevel: string;
  currentLevelEstimate: string;
  levelJustification: string;
  negotiationLevers: string[];
  levelingAdvice: string;
  titleVariants: string[];
}

interface CompResearchBlock {
  block: 'D';
  baseSalaryRange: { low: number; mid: number; high: number };
  totalCompRange: { low: number; mid: number; high: number };
  currency: string;
  sources: { name: string; dataPoint: string }[];
  marketPosition: 'below' | 'at' | 'above';
  negotiationRange: { floor: number; target: number; stretch: number };
  equityNotes?: string;
  benefitsHighlights?: string[];
}

interface PersonalizationBlock {
  block: 'E';
  companyIntel: {
    recentNews: string[];
    techStack?: string[];
    culture?: string;
    growthStage?: string;
  };
  tailoringRecommendations: {
    summaryHook: string;
    keywordsToEmphasize: string[];
    experiencesToHighlight: string[];
    toneSuggestion: string;
  };
  connectionOpportunities: {
    linkedInSearch: string;
    potentialReferrers: string[];
  };
}

interface InterviewPrepBlock {
  block: 'F';
  starStories: {
    situation: string;
    task: string;
    action: string;
    result: string;
    relevantTo: string[];
  }[];
  reflectionPrompts: string[];
  likelyQuestions: {
    question: string;
    category: 'behavioral' | 'technical' | 'situational' | 'values';
    suggestedApproach: string;
  }[];
  questionsToAsk: string[];
}

interface JobEvaluation {
  id: string;
  jobId: string;
  createdAt: Date;
  updatedAt: Date;
  jobTitle: string;
  company: string;
  jobDescriptionText: string;
  roleSummary: RoleSummaryBlock;
  cvMatch: CVMatchBlock;
  levelStrategy: LevelStrategyBlock;
  compResearch: CompResearchBlock;
  personalization: PersonalizationBlock;
  interviewPrep: InterviewPrepBlock;
  fitScore: number;
  recommendation: 'strong_apply' | 'apply' | 'consider' | 'skip';
  aiConfidence: number;
  tokensUsed: number;
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const startTime = Date.now();

  // Parse request first to determine token cost
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({
        error: 'Invalid JSON in request body',
        code: 'VALIDATION_ERROR',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Validate request
  const validation = EvaluationRequestSchema.safeParse(body);
  if (!validation.success) {
    return new Response(
      JSON.stringify({
        error: 'Invalid request',
        code: 'VALIDATION_ERROR',
        details: validation.error.errors,
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const evalRequest = validation.data;
  const isQuickMode = evalRequest.quickMode === true;

  // SECURITY: Validate authentication, check subscription, and deduct tokens
  // Quick mode costs 1 token, full evaluation costs 3 tokens
  const authResult = await authorizeTokenFeature(request, env, {
    requiredProducts: ['tenure_extras'],
    tokenCost: isQuickMode ? 1 : 3,
    resourceName: isQuickMode ? 'quick_evaluation' : 'job_evaluation',
  });

  if (!authResult.success) {
    return authResult.response;
  }

  const { newTokenBalance, auth } = authResult;

  // Check Fireworks API key
  const apiKey = env.FIREWORKS_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: 'API key not configured',
        code: 'MISSING_API_KEY',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    let totalTokens = 0;

    // Prepare resume text for matching
    const resumeLines = formatResumeAsLines(evalRequest.masterResume);

    // Block A: Role Summary (always run) - use fast model
    const blockA = await evaluateBlockA(env, evalRequest.jobTitle, evalRequest.company, evalRequest.jobDescriptionText);
    totalTokens += blockA.tokensUsed;

    // Block B: CV Match (always run) - use fast model
    const blockB = await evaluateBlockB(
      env,
      evalRequest.jobDescriptionText,
      evalRequest.masterResume,
      resumeLines
    );
    totalTokens += blockB.tokensUsed;

    // Calculate fit score from CV match
    const fitScore = calculateFitScore(blockB.block);

    if (isQuickMode) {
      // Quick mode: return only blocks A and B
      const processingTime = Date.now() - startTime;
      const evalId = crypto.randomUUID();
      const now = Date.now();
      const quickRec = getRecommendation(fitScore, blockA.block);

      // Persist quick evaluation to D1
      await persistEvaluation(env, {
        id: evalId,
        userId: auth.userId,
        jobId: evalRequest.jobId,
        jobTitle: evalRequest.jobTitle,
        company: evalRequest.company,
        jobDescriptionText: evalRequest.jobDescriptionText,
        roleSummary: blockA.block,
        cvMatch: blockB.block,
        fitScore,
        recommendation: quickRec,
        aiConfidence: calculateAIConfidence(blockA.block, blockB.block),
        isQuickMode: true,
        tokensUsed: totalTokens,
        now,
      });

      log.info('Quick evaluation completed', {
        jobId: evalRequest.jobId,
        evalId,
        fitScore,
        processingTime,
        tokensUsed: totalTokens,
      });

      return new Response(
        JSON.stringify({
          success: true,
          evaluationId: evalId,
          roleSummary: blockA.block,
          cvMatch: blockB.block,
          fitScore,
          recommendation: quickRec,
          processingTime,
          tokensUsed: totalTokens,
          tokenBalance: newTokenBalance === -1 ? 'unlimited' : newTokenBalance,
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Full evaluation: run blocks C-F using higher quality model
    const blockC = await evaluateBlockC(
      env,
      evalRequest.jobTitle,
      evalRequest.company,
      evalRequest.jobDescriptionText,
      blockA.block,
      evalRequest.targetLevel
    );
    totalTokens += blockC.tokensUsed;

    const blockD = await evaluateBlockD(
      env,
      evalRequest.jobTitle,
      evalRequest.company,
      blockA.block.levelEstimate,
      evalRequest.location
    );
    totalTokens += blockD.tokensUsed;

    const blockE = await evaluateBlockE(
      env,
      evalRequest.jobTitle,
      evalRequest.company,
      evalRequest.jobDescriptionText,
      evalRequest.masterResume,
      blockB.block
    );
    totalTokens += blockE.tokensUsed;

    const blockF = await evaluateBlockF(
      env,
      evalRequest.jobTitle,
      evalRequest.company,
      evalRequest.jobDescriptionText,
      evalRequest.masterResume,
      blockA.block,
      blockB.block
    );
    totalTokens += blockF.tokensUsed;

    // Determine recommendation
    const recommendation = getRecommendation(fitScore, blockA.block);
    const evalId = crypto.randomUUID();
    const now = Date.now();

    // Build full evaluation
    const evaluation: JobEvaluation = {
      id: evalId,
      jobId: evalRequest.jobId,
      createdAt: new Date(),
      updatedAt: new Date(),
      jobTitle: evalRequest.jobTitle,
      company: evalRequest.company,
      jobDescriptionText: evalRequest.jobDescriptionText,
      roleSummary: blockA.block,
      cvMatch: blockB.block,
      levelStrategy: blockC.block,
      compResearch: blockD.block,
      personalization: blockE.block,
      interviewPrep: blockF.block,
      fitScore,
      recommendation,
      aiConfidence: calculateAIConfidence(blockA.block, blockB.block),
      tokensUsed: totalTokens,
    };

    // Persist full evaluation to D1
    await persistEvaluation(env, {
      id: evalId,
      userId: auth.userId,
      jobId: evalRequest.jobId,
      jobTitle: evalRequest.jobTitle,
      company: evalRequest.company,
      jobDescriptionText: evalRequest.jobDescriptionText,
      roleSummary: blockA.block,
      cvMatch: blockB.block,
      levelStrategy: blockC.block,
      compResearch: blockD.block,
      personalization: blockE.block,
      interviewPrep: blockF.block,
      fitScore,
      recommendation,
      aiConfidence: calculateAIConfidence(blockA.block, blockB.block),
      isQuickMode: false,
      tokensUsed: totalTokens,
      now,
    });

    // Mark job as evaluated in apply_jobs
    await env.BILLING_DB.prepare(
      `UPDATE apply_jobs SET evaluated = 1, evaluation_id = ? WHERE id = ? AND user_id = ?`
    )
      .bind(evalId, evalRequest.jobId, auth.userId)
      .run();

    const processingTime = Date.now() - startTime;

    log.info('Full evaluation completed', {
      jobId: evalRequest.jobId,
      fitScore,
      recommendation,
      processingTime,
      tokensUsed: totalTokens,
    });

    return new Response(
      JSON.stringify({
        success: true,
        evaluation,
        processingTime,
        tokenBalance: newTokenBalance === -1 ? 'unlimited' : newTokenBalance,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    log.error('Evaluation error:', error);

    return new Response(
      JSON.stringify({
        error: 'Failed to evaluate job',
        code: 'EVALUATION_FAILED',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// ============================================================================
// BLOCK A: ROLE SUMMARY
// ============================================================================

async function evaluateBlockA(
  env: Env,
  jobTitle: string,
  company: string,
  jobDescription: string
): Promise<{ block: RoleSummaryBlock; tokensUsed: number }> {
  // Use job_analysis model (fast) for Block A
  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) {
    throw new Error('No model configured for job_analysis feature');
  }

  const prompt = `You are an expert career analyst. Analyze this job posting and provide a structured summary.

JOB TITLE: ${jobTitle}
COMPANY: ${company}

JOB DESCRIPTION:
${jobDescription}

Analyze the role and return ONLY valid JSON in this exact format:
{
  "block": "A",
  "title": "Normalized job title",
  "company": "${company}",
  "levelEstimate": "Junior/Mid/Senior/Staff/Principal/Director/VP/C-Level",
  "teamSize": "Estimated team size if mentioned, or null",
  "keyResponsibilities": ["Top 3-5 core responsibilities"],
  "redFlags": ["Any concerning aspects: unrealistic requirements, unclear scope, high turnover signals, etc."],
  "greenFlags": ["Positive indicators: growth opportunity, clear career path, modern tech, good benefits, etc."]
}

GUIDELINES:
- Level estimate should be based on years of experience required, scope of responsibility, and reporting structure
- Red flags include: "rockstar/ninja" language, wearing many hats, unclear job duties, very long requirements list
- Green flags include: specific growth plans, mentorship mentioned, clear tech stack, reasonable requirements
- Be concise but specific`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        maxTokens: 800,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      block: {
        block: 'A',
        title: parsed.title || jobTitle,
        company: parsed.company || company,
        levelEstimate: parsed.levelEstimate || 'Mid',
        teamSize: parsed.teamSize || undefined,
        keyResponsibilities: parsed.keyResponsibilities || [],
        redFlags: parsed.redFlags || [],
        greenFlags: parsed.greenFlags || [],
      },
      tokensUsed,
    };
  } catch (error) {
    log.error('Block A error:', error);
    return {
      block: {
        block: 'A',
        title: jobTitle,
        company,
        levelEstimate: 'Mid',
        keyResponsibilities: ['Unable to analyze job description'],
        redFlags: [],
        greenFlags: [],
      },
      tokensUsed: 0,
    };
  }
}

// ============================================================================
// BLOCK B: CV MATCH
// ============================================================================

async function evaluateBlockB(
  env: Env,
  jobDescription: string,
  resume: MasterResume,
  resumeLines: string[]
): Promise<{ block: CVMatchBlock; tokensUsed: number }> {
  const resumeText = resumeLines.join('\n');

  // Use job_analysis model (fast) for Block B
  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) {
    throw new Error('No model configured for job_analysis feature');
  }

  const prompt = `You are an expert ATS analyzer and resume reviewer. Compare this job description against the candidate's resume.

JOB DESCRIPTION:
${jobDescription}

CANDIDATE'S RESUME (with line numbers):
${resumeText}

Analyze the match and return ONLY valid JSON in this exact format:
{
  "block": "B",
  "overallScore": 75,
  "strongMatches": [
    {
      "requirement": "Specific job requirement",
      "resumeLine": "Exact text from resume that matches",
      "lineNumber": 5,
      "confidence": 0.9
    }
  ],
  "gaps": [
    {
      "requirement": "Job requirement not found in resume",
      "severity": "critical|important|minor",
      "mitigationStrategy": "How candidate could address this gap"
    }
  ],
  "transferableSkills": ["Skills from resume that transfer even if not exact match"]
}

GUIDELINES:
- overallScore: 0-100 based on how well resume matches requirements
- strongMatches: Include EXACT line numbers and text citations from the resume
- gaps severity: "critical" = deal-breaker, "important" = significant but addressable, "minor" = nice-to-have
- confidence: 0-1 how confident the match is (0.9+ for exact keywords, 0.7+ for similar concepts)
- Focus on top 5-8 strongest matches and top 3-5 gaps
- Be specific with line citations`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        maxTokens: 1200,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      block: {
        block: 'B',
        overallScore: Math.min(100, Math.max(0, parsed.overallScore || 50)),
        strongMatches: (parsed.strongMatches || []).map((m: any) => ({
          requirement: m.requirement || '',
          resumeLine: m.resumeLine || '',
          lineNumber: m.lineNumber || 1,
          confidence: Math.min(1, Math.max(0, m.confidence || 0.5)),
        })),
        gaps: (parsed.gaps || []).map((g: any) => ({
          requirement: g.requirement || '',
          severity: ['critical', 'important', 'minor'].includes(g.severity) ? g.severity : 'minor',
          mitigationStrategy: g.mitigationStrategy || undefined,
        })),
        transferableSkills: parsed.transferableSkills || [],
      },
      tokensUsed,
    };
  } catch (error) {
    log.error('Block B error:', error);
    return {
      block: {
        block: 'B',
        overallScore: 50,
        strongMatches: [],
        gaps: [
          {
            requirement: 'Unable to analyze resume match',
            severity: 'minor',
          },
        ],
        transferableSkills: resume.skills.slice(0, 5),
      },
      tokensUsed: 0,
    };
  }
}

// ============================================================================
// BLOCK C: LEVEL STRATEGY
// ============================================================================

async function evaluateBlockC(
  env: Env,
  jobTitle: string,
  company: string,
  jobDescription: string,
  roleSummary: RoleSummaryBlock,
  targetLevel?: string
): Promise<{ block: LevelStrategyBlock; tokensUsed: number }> {
  // Use larger model for complex strategy blocks
  const modelConfig = getModel('fireworks-llama-3.1-405b') || resolveModelForFeature('job_analysis');
  if (!modelConfig) {
    throw new Error('No model available for Block C');
  }

  const prompt = `You are a career strategist specializing in tech leveling and compensation negotiations.

JOB: ${jobTitle} at ${company}
ESTIMATED LEVEL: ${roleSummary.levelEstimate}
${targetLevel ? `CANDIDATE'S TARGET LEVEL: ${targetLevel}` : ''}

JOB DESCRIPTION:
${jobDescription}

Analyze the leveling opportunity and return ONLY valid JSON:
{
  "block": "C",
  "targetLevel": "The level this role represents",
  "currentLevelEstimate": "Candidate's likely current level based on role",
  "levelJustification": "Why this role is at this level (scope, impact, complexity)",
  "negotiationLevers": ["Specific leverage points for level negotiation"],
  "levelingAdvice": "Strategic advice for landing at the right level",
  "titleVariants": ["Alternative titles that map to this level at other companies"]
}

GUIDELINES:
- Consider industry standard leveling (IC1-IC6, L3-L8, etc.)
- negotiationLevers: specific things candidate can point to for higher level
- titleVariants: help candidate compare across companies with different titling`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        maxTokens: 800,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      block: {
        block: 'C',
        targetLevel: parsed.targetLevel || roleSummary.levelEstimate,
        currentLevelEstimate: parsed.currentLevelEstimate || roleSummary.levelEstimate,
        levelJustification: parsed.levelJustification || '',
        negotiationLevers: parsed.negotiationLevers || [],
        levelingAdvice: parsed.levelingAdvice || '',
        titleVariants: parsed.titleVariants || [],
      },
      tokensUsed,
    };
  } catch (error) {
    log.error('Block C error:', error);
    return {
      block: {
        block: 'C',
        targetLevel: roleSummary.levelEstimate,
        currentLevelEstimate: roleSummary.levelEstimate,
        levelJustification: 'Unable to analyze leveling',
        negotiationLevers: [],
        levelingAdvice: '',
        titleVariants: [],
      },
      tokensUsed: 0,
    };
  }
}

// ============================================================================
// BLOCK D: COMP RESEARCH
// ============================================================================

async function evaluateBlockD(
  env: Env,
  jobTitle: string,
  company: string,
  levelEstimate: string,
  location?: string
): Promise<{ block: CompResearchBlock; tokensUsed: number }> {
  // Use larger model for comp research
  const modelConfig = getModel('fireworks-llama-3.1-405b') || resolveModelForFeature('job_analysis');
  if (!modelConfig) {
    throw new Error('No model available for Block D');
  }

  const prompt = `You are a compensation analyst with deep knowledge of tech industry salaries.

JOB: ${jobTitle} at ${company}
LEVEL: ${levelEstimate}
LOCATION: ${location || 'United States (general)'}

Based on your training data knowledge of compensation ranges (through early 2024), estimate salary ranges.

Return ONLY valid JSON:
{
  "block": "D",
  "baseSalaryRange": { "low": 120000, "mid": 150000, "high": 180000 },
  "totalCompRange": { "low": 150000, "mid": 200000, "high": 260000 },
  "currency": "USD",
  "sources": [
    { "name": "levels.fyi estimates", "dataPoint": "P50: $150k base" },
    { "name": "Glassdoor ranges", "dataPoint": "$130k-$170k" }
  ],
  "marketPosition": "at",
  "negotiationRange": { "floor": 140000, "target": 160000, "stretch": 185000 },
  "equityNotes": "RSUs typically vest over 4 years",
  "benefitsHighlights": ["401k match", "Health benefits"]
}

GUIDELINES:
- Base ranges on typical market rates for this role/level/location
- marketPosition: "below"/"at"/"above" market for similar roles
- negotiationRange: realistic targets for compensation negotiation
- Note that this is based on historical data, not real-time market info
- Be conservative in estimates; candidate should verify with current data`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        maxTokens: 600,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      block: {
        block: 'D',
        baseSalaryRange: parsed.baseSalaryRange || { low: 100000, mid: 130000, high: 160000 },
        totalCompRange: parsed.totalCompRange || { low: 120000, mid: 160000, high: 200000 },
        currency: parsed.currency || 'USD',
        sources: parsed.sources || [
          { name: 'AI estimate', dataPoint: 'Based on market knowledge' },
        ],
        marketPosition: ['below', 'at', 'above'].includes(parsed.marketPosition)
          ? parsed.marketPosition
          : 'at',
        negotiationRange: parsed.negotiationRange || {
          floor: 110000,
          target: 140000,
          stretch: 170000,
        },
        equityNotes: parsed.equityNotes || undefined,
        benefitsHighlights: parsed.benefitsHighlights || undefined,
      },
      tokensUsed,
    };
  } catch (error) {
    log.error('Block D error:', error);
    return {
      block: {
        block: 'D',
        baseSalaryRange: { low: 100000, mid: 130000, high: 160000 },
        totalCompRange: { low: 120000, mid: 160000, high: 200000 },
        currency: 'USD',
        sources: [{ name: 'Estimate unavailable', dataPoint: 'Error in analysis' }],
        marketPosition: 'at',
        negotiationRange: { floor: 100000, target: 130000, stretch: 160000 },
      },
      tokensUsed: 0,
    };
  }
}

// ============================================================================
// BLOCK E: PERSONALIZATION
// ============================================================================

async function evaluateBlockE(
  env: Env,
  jobTitle: string,
  company: string,
  jobDescription: string,
  resume: MasterResume,
  cvMatch: CVMatchBlock
): Promise<{ block: PersonalizationBlock; tokensUsed: number }> {
  const resumeSummary = resume.summary || '';
  const topSkills = resume.skills.slice(0, 10).join(', ');
  const matchedSkills = cvMatch.strongMatches.map((m) => m.requirement).join(', ');
  const gaps = cvMatch.gaps.map((g) => g.requirement).join(', ');

  // Use larger model for personalization
  const modelConfig = getModel('fireworks-llama-3.1-405b') || resolveModelForFeature('job_analysis');
  if (!modelConfig) {
    throw new Error('No model available for Block E');
  }

  const prompt = `You are a career coach specializing in application personalization and company research.

JOB: ${jobTitle} at ${company}
CANDIDATE SUMMARY: ${resumeSummary}
TOP SKILLS: ${topSkills}
MATCHED SKILLS: ${matchedSkills}
SKILL GAPS: ${gaps}

JOB DESCRIPTION:
${jobDescription}

Provide personalization recommendations. Return ONLY valid JSON:
{
  "block": "E",
  "companyIntel": {
    "recentNews": ["Notable company news, product launches, or events based on general knowledge"],
    "techStack": ["Technologies the company likely uses based on the JD"],
    "culture": "Brief culture description based on JD tone and signals",
    "growthStage": "startup/scaleup/enterprise"
  },
  "tailoringRecommendations": {
    "summaryHook": "Suggested opening line for tailored resume summary",
    "keywordsToEmphasize": ["Top 5-7 keywords to weave into resume"],
    "experiencesToHighlight": ["Which experiences to prioritize"],
    "toneSuggestion": "Recommended tone for application materials"
  },
  "connectionOpportunities": {
    "linkedInSearch": "Suggested LinkedIn search query to find employees",
    "potentialReferrers": ["Types of roles that might provide referrals"]
  }
}

GUIDELINES:
- companyIntel based on your training data knowledge of ${company}
- Focus on actionable personalization advice
- Keywords should come directly from the job description`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.4,
        maxTokens: 900,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      block: {
        block: 'E',
        companyIntel: {
          recentNews: parsed.companyIntel?.recentNews || [],
          techStack: parsed.companyIntel?.techStack || undefined,
          culture: parsed.companyIntel?.culture || undefined,
          growthStage: parsed.companyIntel?.growthStage || undefined,
        },
        tailoringRecommendations: {
          summaryHook: parsed.tailoringRecommendations?.summaryHook || '',
          keywordsToEmphasize: parsed.tailoringRecommendations?.keywordsToEmphasize || [],
          experiencesToHighlight: parsed.tailoringRecommendations?.experiencesToHighlight || [],
          toneSuggestion: parsed.tailoringRecommendations?.toneSuggestion || 'Professional',
        },
        connectionOpportunities: {
          linkedInSearch:
            parsed.connectionOpportunities?.linkedInSearch || `${company} ${jobTitle}`,
          potentialReferrers: parsed.connectionOpportunities?.potentialReferrers || [],
        },
      },
      tokensUsed,
    };
  } catch (error) {
    log.error('Block E error:', error);
    return {
      block: {
        block: 'E',
        companyIntel: {
          recentNews: [],
        },
        tailoringRecommendations: {
          summaryHook: '',
          keywordsToEmphasize: [],
          experiencesToHighlight: [],
          toneSuggestion: 'Professional',
        },
        connectionOpportunities: {
          linkedInSearch: `${company} ${jobTitle}`,
          potentialReferrers: [],
        },
      },
      tokensUsed: 0,
    };
  }
}

// ============================================================================
// BLOCK F: INTERVIEW PREP
// ============================================================================

async function evaluateBlockF(
  env: Env,
  jobTitle: string,
  company: string,
  jobDescription: string,
  resume: MasterResume,
  roleSummary: RoleSummaryBlock,
  cvMatch: CVMatchBlock
): Promise<{ block: InterviewPrepBlock; tokensUsed: number }> {
  const experiences = resume.experiences
    .slice(0, 3)
    .map((e) => `${e.title} at ${e.company}: ${e.bullets.slice(0, 2).join('; ')}`)
    .join('\n');

  const responsibilities = roleSummary.keyResponsibilities.join(', ');
  const gaps = cvMatch.gaps.map((g) => g.requirement).join(', ');

  // Use larger model for interview prep
  const modelConfig = getModel('fireworks-llama-3.1-405b') || resolveModelForFeature('job_analysis');
  if (!modelConfig) {
    throw new Error('No model available for Block F');
  }

  const prompt = `You are an interview coach preparing a candidate for their interview.

JOB: ${jobTitle} at ${company}
KEY RESPONSIBILITIES: ${responsibilities}
SKILL GAPS TO ADDRESS: ${gaps}

CANDIDATE'S RECENT EXPERIENCE:
${experiences}

JOB DESCRIPTION:
${jobDescription}

Prepare interview materials. Return ONLY valid JSON:
{
  "block": "F",
  "starStories": [
    {
      "situation": "Brief context (where, when, what challenge)",
      "task": "What was your responsibility",
      "action": "Specific actions YOU took",
      "result": "Quantifiable outcome",
      "relevantTo": ["Which job requirements this demonstrates"]
    }
  ],
  "reflectionPrompts": ["Questions candidate should reflect on before interview"],
  "likelyQuestions": [
    {
      "question": "Interview question they're likely to ask",
      "category": "behavioral|technical|situational|values",
      "suggestedApproach": "How to approach answering this question"
    }
  ],
  "questionsToAsk": ["Smart questions for candidate to ask interviewer"]
}

GUIDELINES:
- Generate 2-3 STAR stories based on candidate's actual experience
- Focus on stories that address the job's key responsibilities
- Include questions that address potential skill gaps
- Questions to ask should show genuine interest and research`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.4,
        maxTokens: 1200,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      block: {
        block: 'F',
        starStories: (parsed.starStories || []).map((s: any) => ({
          situation: s.situation || '',
          task: s.task || '',
          action: s.action || '',
          result: s.result || '',
          relevantTo: s.relevantTo || [],
        })),
        reflectionPrompts: parsed.reflectionPrompts || [],
        likelyQuestions: (parsed.likelyQuestions || []).map((q: any) => ({
          question: q.question || '',
          category: ['behavioral', 'technical', 'situational', 'values'].includes(q.category)
            ? q.category
            : 'behavioral',
          suggestedApproach: q.suggestedApproach || '',
        })),
        questionsToAsk: parsed.questionsToAsk || [],
      },
      tokensUsed,
    };
  } catch (error) {
    log.error('Block F error:', error);
    return {
      block: {
        block: 'F',
        starStories: [],
        reflectionPrompts: ['What makes you interested in this role?'],
        likelyQuestions: [
          {
            question: 'Tell me about yourself',
            category: 'behavioral',
            suggestedApproach: 'Focus on relevant experience and motivation for this role',
          },
        ],
        questionsToAsk: ['What does success look like in this role?'],
      },
      tokensUsed: 0,
    };
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Format resume as numbered lines for citation
 */
function formatResumeAsLines(resume: MasterResume): string[] {
  const lines: string[] = [];
  let lineNum = 1;

  if (resume.summary) {
    lines.push(`${lineNum}: SUMMARY: ${resume.summary}`);
    lineNum++;
  }

  lines.push(`${lineNum}: SKILLS: ${resume.skills.join(', ')}`);
  lineNum++;

  for (const exp of resume.experiences) {
    lines.push(`${lineNum}: EXPERIENCE: ${exp.title} at ${exp.company} (${exp.dates})`);
    lineNum++;
    for (const bullet of exp.bullets) {
      lines.push(`${lineNum}: - ${bullet}`);
      lineNum++;
    }
    if (exp.skills && exp.skills.length > 0) {
      lines.push(`${lineNum}: Skills used: ${exp.skills.join(', ')}`);
      lineNum++;
    }
  }

  for (const edu of resume.education) {
    lines.push(
      `${lineNum}: EDUCATION: ${edu.degree} from ${edu.institution}${edu.field ? ` in ${edu.field}` : ''}${edu.graduationDate ? ` (${edu.graduationDate})` : ''}`
    );
    lineNum++;
  }

  if (resume.certifications && resume.certifications.length > 0) {
    lines.push(`${lineNum}: CERTIFICATIONS: ${resume.certifications.join(', ')}`);
  }

  return lines;
}

/**
 * Calculate fit score from CV match results
 */
function calculateFitScore(cvMatch: CVMatchBlock): number {
  let score = cvMatch.overallScore;

  // Penalize for critical gaps
  const criticalGaps = cvMatch.gaps.filter((g) => g.severity === 'critical').length;
  const importantGaps = cvMatch.gaps.filter((g) => g.severity === 'important').length;

  score -= criticalGaps * 15;
  score -= importantGaps * 5;

  // Bonus for strong matches
  const strongMatches = cvMatch.strongMatches.filter((m) => m.confidence > 0.8).length;
  score += Math.min(strongMatches * 2, 10);

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Determine recommendation based on fit score and red flags
 */
function getRecommendation(
  fitScore: number,
  roleSummary: RoleSummaryBlock
): 'strong_apply' | 'apply' | 'consider' | 'skip' {
  const redFlagCount = roleSummary.redFlags.length;

  if (fitScore >= 80 && redFlagCount === 0) {
    return 'strong_apply';
  }

  if (fitScore >= 60 && redFlagCount <= 1) {
    return 'apply';
  }

  if (fitScore >= 40 && redFlagCount <= 2) {
    return 'consider';
  }

  return 'skip';
}

/**
 * Calculate AI confidence in the evaluation
 */
function calculateAIConfidence(roleSummary: RoleSummaryBlock, cvMatch: CVMatchBlock): number {
  // Base confidence
  let confidence = 0.7;

  // Higher confidence if we found clear matches
  if (cvMatch.strongMatches.length >= 5) {
    confidence += 0.1;
  }

  // Higher confidence if we identified responsibilities
  if (roleSummary.keyResponsibilities.length >= 3) {
    confidence += 0.1;
  }

  // Lower confidence if many gaps
  if (cvMatch.gaps.length >= 5) {
    confidence -= 0.1;
  }

  return Math.max(0.5, Math.min(1, confidence));
}

// ============================================================================
// D1 PERSISTENCE
// ============================================================================

async function persistEvaluation(
  env: Env,
  data: {
    id: string;
    userId: string;
    jobId: string;
    jobTitle: string;
    company: string;
    jobDescriptionText: string;
    roleSummary: RoleSummaryBlock;
    cvMatch: CVMatchBlock;
    levelStrategy?: LevelStrategyBlock;
    compResearch?: CompResearchBlock;
    personalization?: PersonalizationBlock;
    interviewPrep?: InterviewPrepBlock;
    fitScore: number;
    recommendation: string;
    aiConfidence: number;
    isQuickMode: boolean;
    tokensUsed: number;
    now: number;
  }
): Promise<void> {
  try {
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
        data.now,
        data.now
      )
      .run();

    // Mark job as evaluated
    await env.BILLING_DB.prepare(
      `UPDATE apply_jobs SET evaluated = 1, evaluation_id = ? WHERE id = ? AND user_id = ?`
    )
      .bind(data.id, data.jobId, data.userId)
      .run();
  } catch (err) {
    // Non-fatal: log and continue — the API response is still returned
    log.warn('Failed to persist evaluation to D1', { evalId: data.id, err });
  }
}

// ============================================================================
// CORS HANDLER
// ============================================================================

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
