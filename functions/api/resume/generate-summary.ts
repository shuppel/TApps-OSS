/**
 * Resume Summary Generation API - Cloudflare Worker
 *
 * Generates professional resume summaries using Fireworks AI.
 * Creates 3 tone variants (professional, conversational, technical)
 * based on wizard input data.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeSubscriptionFeature } from '../../lib/auth-middleware';
import { resumeLog } from '../../lib/logger';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature } from '../../lib/ai/model-registry';

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
}

// ============================================================================
// REQUEST/RESPONSE SCHEMAS
// ============================================================================

const SummaryGenerationRequestSchema = z.object({
  // Wizard answers - required fields
  roleTarget: z.string().min(2, 'Role target is required'),
  keyStrengths: z.array(z.string()).min(1, 'At least one key strength is required'),
  topAchievement: z.string().min(10, 'Top achievement must be at least 10 characters'),
  yearsExperience: z.string().min(1, 'Years of experience is required'),
  differentiator: z.string().min(5, 'Differentiator is required'),
  tone: z.enum(['professional', 'conversational', 'technical']).default('professional'),

  // Optional context
  existingSummary: z.string().optional(),
  skills: z.array(z.string()).optional(),
  experienceTitles: z.array(z.string()).optional(),
});

type SummaryGenerationRequest = z.infer<typeof SummaryGenerationRequestSchema>;

interface SummaryVariant {
  tone: 'professional' | 'conversational' | 'technical';
  summary: string;
  highlights: string[];
}

interface SummaryGenerationResponse {
  success: boolean;
  variants: SummaryVariant[];
  reasoning: string;
  processingTime: number;
  aiTokensUsed: number;
}

// ============================================================================
// AI PROMPTS
// ============================================================================

const SYSTEM_PROMPT = `You are a senior career coach and resume expert with 15+ years of experience helping professionals land their dream roles. Your expertise includes:

- Writing compelling professional summaries that open doors
- Understanding how recruiters scan resumes (6-7 second rule)
- Balancing keyword optimization with authentic storytelling
- Tailoring tone for different industries and career levels

RESUME SUMMARY BEST PRACTICES:
1. Lead with value - what you bring, not what you want
2. Be specific and quantifiable where possible
3. Match the tone to the target role/industry
4. Stay concise: 2-4 sentences max (60-80 words)
5. Include years of experience when relevant
6. Highlight 2-3 key strengths that differentiate
7. End with forward momentum (seeking/positioned for)

AVOID:
- Generic buzzwords ("hard worker", "team player" without context)
- Objective statements (what YOU want vs what you OFFER)
- Third-person voice ("John is...")
- Passive language
- Keyword stuffing

The summary should read like an elevator pitch - immediate impact, memorable, and leave them wanting more.`;

// ============================================================================
// MAIN HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const startTime = Date.now();

  // SECURITY: Validate authentication and check subscription
  const authResult = await authorizeSubscriptionFeature(request, env, {
    requiredProducts: ['tenure_extras', 'taco_club'],
  });

  if (!authResult.success) {
    return authResult.response;
  }

  const { auth } = authResult;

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
    const validation = SummaryGenerationRequestSchema.safeParse(body);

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

    const requestData = validation.data;

    resumeLog.info('Generating summary for user:', auth.userId, {
      roleTarget: requestData.roleTarget,
      yearsExperience: requestData.yearsExperience,
      tone: requestData.tone,
    });

    // Generate summaries using Fireworks
    const result = await generateSummaries(requestData, env);

    const processingTime = Date.now() - startTime;

    const response: SummaryGenerationResponse = {
      success: true,
      variants: result.variants,
      reasoning: result.reasoning,
      processingTime,
      aiTokensUsed: result.tokensUsed,
    };

    resumeLog.info('Summary generation complete:', {
      userId: auth.userId,
      variants: result.variants.length,
      processingTime,
      tokensUsed: result.tokensUsed,
    });

    return new Response(
      JSON.stringify(response),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    resumeLog.error('Summary generation error:', error);

    // Handle specific error types
    if (error instanceof Error) {
      if (error.message.includes('rate limit') || error.message.includes('429')) {
        return new Response(
          JSON.stringify({
            error: 'Rate limited',
            code: 'RATE_LIMITED',
            message: 'AI service is currently experiencing high demand. Please try again in a moment.',
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(
      JSON.stringify({
        error: 'Failed to generate summary',
        code: 'GENERATION_FAILED',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate summary variants using Fireworks AI
 */
async function generateSummaries(
  data: SummaryGenerationRequest,
  env: Env
): Promise<{ variants: SummaryVariant[]; reasoning: string; tokensUsed: number }> {
  const userPrompt = buildPrompt(data);

  // Resolve model for summary generation
  const modelConfig = resolveModelForFeature('summary_generate');
  if (!modelConfig) {
    throw new Error('No model configured for summary_generate feature');
  }

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        maxTokens: 1500,
        jsonMode: true,
      },
      env
    );

    // Parse JSON response
    const parsed = parseAIResponse(response.content);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      variants: parsed.variants,
      reasoning: parsed.reasoning,
      tokensUsed,
    };
  } catch (error) {
    resumeLog.error('AI generation error:', error);
    throw error;
  }
}

/**
 * Build the user prompt with wizard data
 */
function buildPrompt(data: SummaryGenerationRequest): string {
  const sections: string[] = [];

  // Core wizard answers
  sections.push(`TARGET ROLE: ${data.roleTarget}`);
  sections.push(`YEARS OF EXPERIENCE: ${data.yearsExperience}`);
  sections.push(`KEY STRENGTHS: ${data.keyStrengths.join(', ')}`);
  sections.push(`TOP ACHIEVEMENT: ${data.topAchievement}`);
  sections.push(`WHAT SETS THEM APART: ${data.differentiator}`);
  sections.push(`PREFERRED TONE (priority): ${data.tone}`);

  // Optional context
  if (data.skills && data.skills.length > 0) {
    sections.push(`RELEVANT SKILLS: ${data.skills.join(', ')}`);
  }

  if (data.experienceTitles && data.experienceTitles.length > 0) {
    sections.push(`PREVIOUS ROLES: ${data.experienceTitles.join(', ')}`);
  }

  if (data.existingSummary) {
    sections.push(`EXISTING SUMMARY (for reference): ${data.existingSummary}`);
  }

  return `Generate 3 professional resume summary variants based on this candidate information:

${sections.join('\n\n')}

INSTRUCTIONS:
1. Create 3 summaries in different tones:
   - professional: Polished, formal, executive presence
   - conversational: Warm, approachable, authentic voice
   - technical: Precise, expertise-focused, skills-forward

2. Each summary must:
   - Be 2-4 sentences (60-80 words)
   - Lead with value proposition
   - Include years of experience contextually
   - Weave in key strengths naturally
   - Mention the top achievement or reference similar impact
   - Highlight what makes them different

3. Prioritize the user's preferred tone (${data.tone}) - make that variant the strongest/most refined.

4. For each variant, provide 2-3 "highlights" that explain why specific choices were made (e.g., "Strong quantified opening", "Technical credibility established early", "Forward-looking closer").

Return ONLY valid JSON in this exact format:
{
  "variants": [
    {
      "tone": "professional",
      "summary": "The professional summary text here...",
      "highlights": ["Highlight 1", "Highlight 2"]
    },
    {
      "tone": "conversational", 
      "summary": "The conversational summary text here...",
      "highlights": ["Highlight 1", "Highlight 2"]
    },
    {
      "tone": "technical",
      "summary": "The technical summary text here...",
      "highlights": ["Highlight 1", "Highlight 2"]
    }
  ],
  "reasoning": "Brief explanation of how the summaries were crafted, key themes emphasized, and why certain approaches were chosen for each tone."
}`;
}

/**
 * Parse and validate AI response JSON
 */
function parseAIResponse(text: string): { variants: SummaryVariant[]; reasoning: string } {
  // Extract JSON from response (handle markdown code blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in AI response');
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);

    // Validate structure
    if (!Array.isArray(parsed.variants) || parsed.variants.length === 0) {
      throw new Error('Invalid variants array in response');
    }

    if (typeof parsed.reasoning !== 'string') {
      throw new Error('Missing or invalid reasoning in response');
    }

    // Ensure all required tone variants exist
    const requiredTones = ['professional', 'conversational', 'technical'];
    const foundTones = new Set(parsed.variants.map((v: { tone: string }) => v.tone));

    for (const tone of requiredTones) {
      if (!foundTones.has(tone)) {
        // Generate missing variant from an existing one
        const existing = parsed.variants[0];
        parsed.variants.push({
          tone,
          summary: existing.summary,
          highlights: existing.highlights,
        });
      }
    }

    // Validate each variant
    const validatedVariants: SummaryVariant[] = parsed.variants.map((v: { tone: string; summary: unknown; highlights: unknown }) => ({
      tone: v.tone,
      summary: typeof v.summary === 'string' ? v.summary.trim() : '',
      highlights: Array.isArray(v.highlights) ? v.highlights.slice(0, 3) : ['AI-generated summary'],
    }));

    return {
      variants: validatedVariants,
      reasoning: parsed.reasoning,
    };
  } catch (error) {
    resumeLog.error('Failed to parse AI response:', error, { text: text.slice(0, 200) });
    throw new Error(`Failed to parse AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
