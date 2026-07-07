/**
 * 360 Snapshot API
 *
 * Generates an AI-powered synthesis of a review cycle by aggregating:
 * - Self-review data (passed from client)
 * - External feedback responses (fetched from D1, decrypted)
 * - Accomplishments context (passed from client)
 * - Accolades context (passed from client)
 *
 * POST /api/prosper/snapshot/:cycleId
 *
 * Requires: tenure_extras or taco_club subscription
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../../lib/logger';
import { authorizeSubscriptionFeature, type AuthEnv } from '../../../lib/auth-middleware';
import { decryptData } from '../../../lib/feedback-crypto';
import { generateCompletion } from '../../../lib/ai/provider';
import { resolveModelForFeature } from '../../../lib/ai/model-registry';

const log = createLogger('SnapshotSynthesis');

interface Env extends AuthEnv {
  FIREWORKS_API_KEY?: string;
  FEEDBACK_ENCRYPTION_SECRET: string;
}

// Request body from client (local-first data)
interface SynthesisRequest {
  selfReview?: {
    ratings: Record<string, number>;
    accomplishments: string;
    challenges: string;
    goalsForNext: string;
    areasForGrowth: string;
    responses: Record<string, string>;
  };
  accomplishments?: Array<{
    title: string;
    description: string;
    date: string;
    impact?: string;
  }>;
  accolades?: Array<{
    title: string;
    description: string;
    source: string;
    date: string;
  }>;
  cycleName: string;
  periodStart: string;
  periodEnd: string;
  company: string;
  title: string;
}

// Decrypted feedback response structure
interface FeedbackResponseData {
  submitterName?: string;
  submitterEmail?: string;
  relationship: string;
  isAnonymous: boolean;
  ratings: Record<string, number>;
  responses: Record<string, string>;
  strengths: string;
  areasForImprovement: string;
  additionalComments?: string;
}

// Aggregated rating structure
interface AggregatedRating {
  average: number;
  count: number;
  selfRating?: number;
  externalAverage?: number;
}

// Snapshot response structure
interface SnapshotResponse {
  generatedAt: string;
  aggregatedRatings: Record<string, AggregatedRating>;
  aiNarrative: {
    strengths: string;
    growthAreas: string;
    overallThemes: string;
  };
  feedbackCount: number;
  anonymousCount: number;
  sourcesIncluded: string[];
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  params: Record<string, string>;
}): Promise<Response> {
  const { request, env, params } = context;
  const cycleId = params.cycleId;

  try {
    // Auth check + Premium check - requires tenure_extras or taco_club
    const authResult = await authorizeSubscriptionFeature(request, env, {
      requiredProducts: ['tenure_extras', 'taco_club'],
    });

    if (!authResult.success) {
      // Return the response from the middleware (includes proper error codes)
      return new Response(authResult.response.body, {
        status: authResult.response.status,
        headers: CORS_HEADERS,
      });
    }

    const userId = authResult.auth.userId;
    const body = (await request.json()) as SynthesisRequest;

    // Fetch feedback requests for this cycle owned by this user
    const feedbackRequests = await env.BILLING_DB.prepare(
      `SELECT id, access_code, source, status, recipient_name
       FROM feedback_requests
       WHERE cycle_id = ? AND user_id = ?`
    )
      .bind(cycleId, userId)
      .all();

    if (!feedbackRequests.results || feedbackRequests.results.length === 0) {
      // No feedback requests - can still generate snapshot from self-review
      log.info('No feedback requests found, generating snapshot from self-review only', {
        cycleId,
        userId,
      });
    }

    // Fetch and decrypt all submitted feedback responses
    const decryptedResponses: Array<{
      source: string;
      data: FeedbackResponseData;
    }> = [];
    let anonymousCount = 0;
    const sourcesIncluded: Set<string> = new Set();

    for (const req of feedbackRequests.results || []) {
      if (req.status !== 'submitted') continue;

      const response = await env.BILLING_DB.prepare(
        `SELECT encrypted_response, encryption_iv, source
         FROM feedback_responses
         WHERE feedback_request_id = ?`
      )
        .bind(req.id)
        .first();

      if (response && response.encrypted_response) {
        try {
          const decrypted = await decryptData<FeedbackResponseData>(
            {
              ciphertext: response.encrypted_response as string,
              iv: response.encryption_iv as string,
            },
            env.FEEDBACK_ENCRYPTION_SECRET,
            req.access_code as string
          );

          decryptedResponses.push({
            source: req.source as string,
            data: decrypted,
          });
          sourcesIncluded.add(req.source as string);

          if (decrypted.isAnonymous) {
            anonymousCount++;
          }
        } catch (decryptError) {
          log.error('Failed to decrypt feedback response', {
            requestId: req.id,
            error: decryptError,
          });
        }
      }
    }

    // Add self-review to sources if provided
    if (body.selfReview) {
      sourcesIncluded.add('self');
    }

    // Check minimum feedback requirement (1 external OR self-review)
    if (decryptedResponses.length === 0 && !body.selfReview) {
      return new Response(
        JSON.stringify({
          error: 'At least a completed self-review or one external feedback response is required',
          code: 'INSUFFICIENT_DATA',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Aggregate ratings
    const aggregatedRatings = aggregateRatings(body.selfReview?.ratings, decryptedResponses);

    // Build AI prompt
    const prompt = buildSynthesisPrompt({
      cycleName: body.cycleName,
      periodStart: body.periodStart,
      periodEnd: body.periodEnd,
      company: body.company,
      title: body.title,
      selfReview: body.selfReview,
      externalFeedback: decryptedResponses,
      accomplishments: body.accomplishments,
      accolades: body.accolades,
      aggregatedRatings,
      anonymousCount,
    });

    // Call Fireworks AI
    const modelConfig = resolveModelForFeature('job_analysis');
    if (!modelConfig) {
      return new Response(
        JSON.stringify({ error: 'AI service not configured', code: 'MISSING_MODEL' }),
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const aiResponse = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        maxTokens: 4096,
      },
      env
    );

    // Parse AI response
    const aiText = aiResponse.content || '';
    const narrative = parseNarrativeFromAI(aiText);

    // Build snapshot response
    const snapshot: SnapshotResponse = {
      generatedAt: new Date().toISOString(),
      aggregatedRatings,
      aiNarrative: narrative,
      feedbackCount: decryptedResponses.length + (body.selfReview ? 1 : 0),
      anonymousCount,
      sourcesIncluded: Array.from(sourcesIncluded),
    };

    log.info('360 Snapshot generated successfully', {
      cycleId,
      userId,
      feedbackCount: snapshot.feedbackCount,
      sources: snapshot.sourcesIncluded,
    });

    return new Response(JSON.stringify(snapshot), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (error) {
    log.error('Failed to generate 360 Snapshot', error);
    return new Response(
      JSON.stringify({ error: 'Failed to generate snapshot', code: 'INTERNAL_ERROR' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function aggregateRatings(
  selfRatings: Record<string, number> | undefined,
  externalFeedback: Array<{ source: string; data: FeedbackResponseData }>
): Record<string, AggregatedRating> {
  const ratingKeys = [
    'technicalSkills',
    'communication',
    'leadership',
    'problemSolving',
    'collaboration',
    'initiative',
  ];

  const result: Record<string, AggregatedRating> = {};

  for (const key of ratingKeys) {
    const externalValues: number[] = [];

    for (const feedback of externalFeedback) {
      const value = feedback.data.ratings?.[key];
      if (typeof value === 'number' && value >= 1 && value <= 5) {
        externalValues.push(value);
      }
    }

    const selfRating = selfRatings?.[key];
    const hasSelf = typeof selfRating === 'number' && selfRating >= 1 && selfRating <= 5;
    const hasExternal = externalValues.length > 0;

    if (!hasSelf && !hasExternal) continue;

    const externalAverage = hasExternal
      ? externalValues.reduce((a, b) => a + b, 0) / externalValues.length
      : undefined;

    // Calculate overall average including self
    const allValues = [...externalValues];
    if (hasSelf) allValues.push(selfRating);

    const average = allValues.reduce((a, b) => a + b, 0) / allValues.length;

    result[key] = {
      average: Math.round(average * 10) / 10, // Round to 1 decimal
      count: allValues.length,
      selfRating: hasSelf ? selfRating : undefined,
      externalAverage: externalAverage ? Math.round(externalAverage * 10) / 10 : undefined,
    };
  }

  return result;
}

function buildSynthesisPrompt(data: {
  cycleName: string;
  periodStart: string;
  periodEnd: string;
  company: string;
  title: string;
  selfReview?: SynthesisRequest['selfReview'];
  externalFeedback: Array<{ source: string; data: FeedbackResponseData }>;
  accomplishments?: SynthesisRequest['accomplishments'];
  accolades?: SynthesisRequest['accolades'];
  aggregatedRatings: Record<string, AggregatedRating>;
  anonymousCount: number;
}): string {
  const {
    cycleName,
    periodStart,
    periodEnd,
    company,
    title,
    selfReview,
    externalFeedback,
    accomplishments,
    accolades,
    aggregatedRatings,
    anonymousCount,
  } = data;

  const totalFeedback = externalFeedback.length + (selfReview ? 1 : 0);

  let prompt = `You are synthesizing a 360-degree performance review for a professional.

## Context
- Review Cycle: ${cycleName}
- Period: ${periodStart} to ${periodEnd}
- Role: ${title} at ${company}
- Total Feedback Sources: ${totalFeedback} (${anonymousCount} anonymous)

## Aggregated Ratings (1-5 scale)
${Object.entries(aggregatedRatings)
  .map(([key, val]) => `- ${formatRatingKey(key)}: ${val.average}/5 (${val.count} ratings)`)
  .join('\n')}

`;

  if (selfReview) {
    prompt += `## Self-Review
- Accomplishments: ${selfReview.accomplishments || 'Not provided'}
- Challenges: ${selfReview.challenges || 'Not provided'}
- Goals for Next Period: ${selfReview.goalsForNext || 'Not provided'}
- Areas for Growth: ${selfReview.areasForGrowth || 'Not provided'}

`;
  }

  if (externalFeedback.length > 0) {
    prompt += `## External Feedback\n`;
    externalFeedback.forEach((fb, idx) => {
      const sourceLabel = fb.data.isAnonymous ? 'Anonymous' : fb.data.submitterName || 'Reviewer';
      const relationship = fb.data.relationship || fb.source;
      prompt += `
### Reviewer ${idx + 1} (${sourceLabel} - ${relationship})
- Strengths: ${fb.data.strengths || 'Not provided'}
- Areas for Improvement: ${fb.data.areasForImprovement || 'Not provided'}
${fb.data.additionalComments ? `- Additional Comments: ${fb.data.additionalComments}` : ''}
`;
    });
  }

  if (accomplishments && accomplishments.length > 0) {
    prompt += `\n## Accomplishments During This Period\n`;
    accomplishments.forEach((acc) => {
      prompt += `- ${acc.title}: ${acc.description}${acc.impact ? ` (Impact: ${acc.impact})` : ''}\n`;
    });
  }

  if (accolades && accolades.length > 0) {
    prompt += `\n## Accolades Received\n`;
    accolades.forEach((acc) => {
      prompt += `- ${acc.title} from ${acc.source}: ${acc.description}\n`;
    });
  }

  prompt += `
## Your Task
Synthesize all the above information into a comprehensive 360 Snapshot. Generate three sections:

1. **STRENGTHS** (150-200 words)
   - Identify common themes across feedback sources
   - Highlight standout skills and qualities
   - Reference specific accomplishments where relevant
   - Use quantifiers like "Multiple reviewers noted..." or "Consistently demonstrated..."

2. **GROWTH_AREAS** (150-200 words)
   - Identify improvement opportunities mentioned by multiple sources
   - Be constructive and actionable
   - Connect to career development goals if mentioned
   - Do NOT be harsh or overly critical

3. **OVERALL_THEMES** (100-150 words)
   - High-level patterns and insights
   - Career trajectory observations
   - Summary of the review period

## Rules
- Do NOT quote feedback verbatim
- Do NOT attribute feedback to specific individuals (maintain anonymity)
- Be professional and constructive
- Focus on patterns, not individual opinions
- Use specific examples where available

## Response Format
Return your response in exactly this format:

STRENGTHS:
[Your strengths synthesis here]

GROWTH_AREAS:
[Your growth areas synthesis here]

OVERALL_THEMES:
[Your overall themes synthesis here]
`;

  return prompt;
}

function formatRatingKey(key: string): string {
  const map: Record<string, string> = {
    technicalSkills: 'Technical Skills',
    communication: 'Communication',
    leadership: 'Leadership',
    problemSolving: 'Problem Solving',
    collaboration: 'Collaboration',
    initiative: 'Initiative',
  };
  return map[key] || key;
}

function parseNarrativeFromAI(text: string): {
  strengths: string;
  growthAreas: string;
  overallThemes: string;
} {
  const sections = {
    strengths: '',
    growthAreas: '',
    overallThemes: '',
  };

  // Parse STRENGTHS section
  const strengthsMatch = text.match(/STRENGTHS:\s*([\s\S]*?)(?=GROWTH_AREAS:|$)/i);
  if (strengthsMatch) {
    sections.strengths = strengthsMatch[1].trim();
  }

  // Parse GROWTH_AREAS section
  const growthMatch = text.match(/GROWTH_AREAS:\s*([\s\S]*?)(?=OVERALL_THEMES:|$)/i);
  if (growthMatch) {
    sections.growthAreas = growthMatch[1].trim();
  }

  // Parse OVERALL_THEMES section
  const themesMatch = text.match(/OVERALL_THEMES:\s*([\s\S]*?)$/i);
  if (themesMatch) {
    sections.overallThemes = themesMatch[1].trim();
  }

  return sections;
}
