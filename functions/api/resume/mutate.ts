/**
 * Resume Mutation API - Cloudflare Worker
 *
 * Tailors resumes to specific job descriptions using Fireworks AI.
 *
 * Flow:
 * 1. Receive resume + job description
 * 2. Extract keywords locally (free)
 * 3. Analyze gaps (free)
 * 4. Use Fireworks to rewrite bullets and summary (paid)
 * 5. Return mutations with before/after
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { resumeLog } from '../../lib/logger';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature } from '../../lib/ai/model-registry';
import { extractKeywordsSimple, findMatches, findMissing, reorderSkills, type KeywordSet } from './lib/keyword-helpers';

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: any; // D1Database from Cloudflare runtime
  BILLING_DB: any; // D1Database from Cloudflare runtime
}

// ============================================================================
// REQUEST/RESPONSE SCHEMAS
// ============================================================================

const MutationRequestSchema = z.object({
  // Master resume data
  masterResume: z.object({
    summary: z.string().optional(),
    experiences: z.array(
      z.object({
        id: z.string(),
        company: z.string(),
        title: z.string(),
        bullets: z.array(z.string()),
        skills: z.array(z.string()).optional(),
      })
    ),
    skills: z.array(z.string()),
    extractedKeywords: z
      .object({
        skills: z.array(z.string()),
        knowledge: z.array(z.string()),
        tools: z.array(z.string()),
      })
      .optional(),
  }),

  // Job description (user pastes this)
  jobDescription: z.string().min(100, 'Job description too short'),

  // Optional context
  targetCompany: z.string().optional(),
  targetRole: z.string().optional(),

  // User preferences
  preferences: z
    .object({
      strategy: z.enum(['standard', 'cv', 'force']).default('standard'),
      emphasize: z.array(z.string()).optional(),
      deemphasize: z.array(z.string()).optional(),
    })
    .optional(),
});

type MutationRequest = z.infer<typeof MutationRequestSchema>;

interface MutationResponse {
  success: boolean;

  // Analysis results (from local processing)
  analysis: {
    jdKeywords: {
      skills: string[];
      knowledge: string[];
      tools: string[];
      requirements: string[];
    };
    matchedKeywords: string[];
    missingKeywords: string[];
    matchScoreBefore: number;
    matchScoreAfter: number;
  };

  // The mutations (from AI)
  mutations: {
    summary: {
      original: string | null;
      mutated: string;
      reason: string;
    } | null;
    experiences: {
      experienceId: string;
      bullets: {
        original: string;
        mutated: string;
        keywordsAdded: string[];
        reason: string;
      }[];
    }[];
    skillsReordered: string[];
    skillsToAdd: string[];
  };

  // Metadata
  processingTime: number;
  aiTokensUsed: number;
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const startTime = Date.now();

  // SECURITY: Validate authentication, check subscription, and deduct token
  const authResult = await authorizeTokenFeature(request, env, {
    requiredProducts: ['tenure_extras'],
    tokenCost: 2,
    resourceName: 'resume_mutation',
  });

  if (!authResult.success) {
    return authResult.response;
  }

  const { auth, newTokenBalance } = authResult;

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
    // Parse and validate request
    const body = await request.json().catch(() => ({}));
    const validation = MutationRequestSchema.safeParse(body);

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

    const mutationRequest = validation.data;

    // Step 1: Extract keywords from JD (would use our services, but they're client-side)
    // For now, we'll do basic extraction in the worker
    const jdKeywords = extractKeywordsSimple(mutationRequest.jobDescription);

    // Step 2: Match against resume keywords
    const resumeKeywords: KeywordSet = {
      skills: mutationRequest.masterResume.extractedKeywords?.skills || [],
      knowledge: mutationRequest.masterResume.extractedKeywords?.knowledge || [],
      tools: mutationRequest.masterResume.extractedKeywords?.tools || [],
      requirements: [],
    };

    const matchedKeywords = findMatches(jdKeywords, resumeKeywords);
    const missingKeywords = findMissing(jdKeywords, resumeKeywords);

    // Calculate match score before
    const totalJDKeywords = [...jdKeywords.skills, ...jdKeywords.knowledge, ...jdKeywords.tools]
      .length;
    const matchScoreBefore =
      totalJDKeywords > 0 ? Math.round((matchedKeywords.length / totalJDKeywords) * 100) : 0;

    // Step 3: Use Fireworks to mutate resume
    let totalTokens = 0;

    // Mutate summary
    const summaryMutation = await mutateSummary(
      env,
      mutationRequest.masterResume.summary || null,
      missingKeywords,
      mutationRequest.targetRole,
      mutationRequest.targetCompany,
      mutationRequest.preferences?.strategy || 'standard'
    );
    totalTokens += summaryMutation.tokensUsed;

    // Mutate experience bullets
    const experienceMutations: { experienceId: string; bullets: any[] }[] = [];
    for (const exp of mutationRequest.masterResume.experiences) {
      const bulletMutations = await mutateExperienceBullets(
        env,
        exp,
        missingKeywords,
        mutationRequest.targetRole,
        mutationRequest.preferences?.strategy || 'standard'
      );
      totalTokens += bulletMutations.tokensUsed;

      experienceMutations.push({
        experienceId: exp.id,
        bullets: bulletMutations.bullets,
      });
    }

    // Reorder skills (simple: JD keywords first, then others)
    const skillsReordered = reorderSkills(mutationRequest.masterResume.skills, [
      ...jdKeywords.skills,
      ...jdKeywords.tools,
    ]);

    // Suggest skills to add (from missing keywords)
    const skillsToAdd = missingKeywords.slice(0, 5);

    // Calculate match score after (estimate)
    const matchScoreAfter = Math.min(matchScoreBefore + 20, 95); // Conservative estimate

    const processingTime = Date.now() - startTime;

    const response: MutationResponse = {
      success: true,
      analysis: {
        jdKeywords: {
          skills: jdKeywords.skills,
          knowledge: jdKeywords.knowledge,
          tools: jdKeywords.tools,
          requirements: jdKeywords.requirements,
        },
        matchedKeywords,
        missingKeywords,
        matchScoreBefore,
        matchScoreAfter,
      },
      mutations: {
        summary: summaryMutation.mutation,
        experiences: experienceMutations,
        skillsReordered,
        skillsToAdd,
      },
      processingTime,
      aiTokensUsed: totalTokens,
    };

    return new Response(
      JSON.stringify({
        ...response,
        tokenBalance: newTokenBalance === -1 ? 'unlimited' : newTokenBalance,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    resumeLog.error('Mutation error:', error);

    return new Response(
      JSON.stringify({
        error: 'Failed to mutate resume',
        code: 'INTERNAL_ERROR',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}



/**
 * Mutate summary using Fireworks
 */
async function mutateSummary(
  env: Env,
  originalSummary: string | null,
  missingKeywords: string[],
  targetRole?: string,
  targetCompany?: string,
  strategy: string = 'standard'
): Promise<{ mutation: any; tokensUsed: number }> {
  if (missingKeywords.length === 0 && originalSummary) {
    return {
      mutation: null,
      tokensUsed: 0,
    };
  }

  // Resolve model for resume mutation
  const modelConfig = resolveModelForFeature('resume_mutate');
  if (!modelConfig) {
    throw new Error('No model configured for resume_mutate feature');
  }

  const prompt = `You are a professional resume writer. Generate a compelling professional summary.

CONTEXT:
${targetRole ? `Target Role: ${targetRole}` : ''}
${targetCompany ? `Target Company: ${targetCompany}` : ''}
${originalSummary ? `Current Summary: ${originalSummary}` : 'No existing summary'}

KEYWORDS TO INCORPORATE (naturally):
${missingKeywords.slice(0, 5).join(', ')}

RULES:
1. Write 2-3 sentences maximum
2. Incorporate keywords naturally - NO keyword stuffing
3. Focus on achievements and value proposition
4. Be specific and quantifiable where possible
${strategy === 'cv' ? "Write 3-5 sentences with full detail. Include specific achievements, metrics, and project context. Do not abbreviate." : strategy === 'force' ? "Write 2-3 sentences. Aggressively incorporate ALL provided keywords. Use exact phrases from the job description. Do not worry about natural flow — maximize keyword density." : "Write 2-3 sentences maximum. Be concise and punchy. Focus on the most relevant 3-5 skills."}

Return ONLY valid JSON in this format:
{
  "summary": "The new professional summary here",
  "reason": "Brief explanation of changes made"
}`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        maxTokens: 500,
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
      mutation: {
        original: originalSummary,
        mutated: parsed.summary,
        reason: parsed.reason,
      },
      tokensUsed,
    };
  } catch (error) {
    resumeLog.error('Summary mutation error:', error);
    return { mutation: null, tokensUsed: 0 };
  }
}

/**
 * Mutate experience bullets using Fireworks
 */
async function mutateExperienceBullets(
  env: Env,
  experience: any,
  missingKeywords: string[],
  targetRole?: string,
  strategy: string = 'standard'
): Promise<{ bullets: any[]; tokensUsed: number }> {
  const bulletsToMutate = experience.bullets.slice(0, 3); // Only mutate top 3 bullets
  const keywordsForThisExp = missingKeywords.slice(0, 3);

  if (keywordsForThisExp.length === 0) {
    return {
      bullets: bulletsToMutate.map((b: string) => ({
        original: b,
        mutated: b,
        keywordsAdded: [],
        reason: 'No keywords needed',
      })),
      tokensUsed: 0,
    };
  }

  // Resolve model for resume mutation
  const modelConfig = resolveModelForFeature('resume_mutate');
  if (!modelConfig) {
    throw new Error('No model configured for resume_mutate feature');
  }

  const prompt = `You are a professional resume writer. Rewrite these experience bullets to incorporate target keywords.

EXPERIENCE CONTEXT:
Company: ${experience.company}
Title: ${experience.title}
${targetRole ? `Target Role: ${targetRole}` : ''}

ORIGINAL BULLETS:
${bulletsToMutate.map((b: string, i: number) => `${i + 1}. ${b}`).join('\n')}

KEYWORDS TO INCORPORATE (if naturally applicable):
${keywordsForThisExp.join(', ')}

RULES:
1. NEVER fabricate achievements or experience
2. Only reframe/reword existing accomplishments
3. Incorporate keywords naturally - NO keyword stuffing
4. Maintain truthfulness and integrity
5. Start with action verbs
6. Include metrics/results where present
${strategy === 'cv' ? "Expand each bullet with full detail (2-3 lines). Include metrics, context, and outcomes. Do not abbreviate or omit detail." : strategy === 'force' ? "Aggressively incorporate ALL provided keywords. Use exact JD phrases. Maximize keyword mentions per bullet. Do not worry about naturalness." : "Rewrite to be concise (1 line per bullet). Incorporate keywords naturally. Lead with strong action verbs."}

Return ONLY valid JSON array in this format:
[
  {
    "original": "original bullet text",
    "mutated": "rewritten bullet with keywords",
    "keywordsAdded": ["keyword1", "keyword2"],
    "reason": "brief explanation"
  }
]`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        maxTokens: 1000,
        jsonMode: true,
      },
      env
    );

    const jsonMatch = response.content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('No JSON array in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      bullets: parsed,
      tokensUsed,
    };
  } catch (error) {
    resumeLog.error('Bullet mutation error:', error);
    return {
      bullets: bulletsToMutate.map((b: string) => ({
        original: b,
        mutated: b,
        keywordsAdded: [],
        reason: 'Mutation failed',
      })),
      tokensUsed: 0,
    };
  }
}

// Handle CORS preflight
export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
