/**
 * Cover Letter Generator API
 *
 * POST /api/apply/cover-letter
 *
 * Generates a tailored cover letter using Fireworks AI.
 * Cost: 1 token
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature } from '../../lib/ai/model-registry';

const log = createLogger('Apply:CoverLetter');

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

const ExperienceSchema = z.object({
  title: z.string(),
  company: z.string(),
  startDate: z.string(),
  endDate: z.string().optional(),
  bullets: z.array(z.string()),
});

const RequestSchema = z.object({
  jobTitle: z.string(),
  company: z.string(),
  jobDescriptionText: z.string().min(50),
  applicantName: z.string(),
  applicantEmail: z.string().email(),
  summary: z.string().optional(),
  experiences: z.array(ExperienceSchema).min(1),
  skills: z.array(z.string()),
  archetype: z.string().optional(),
  tone: z
    .enum(['professional', 'conversational', 'enthusiastic'])
    .optional()
    .default('professional'),
  maxWords: z.number().int().min(150).max(600).optional().default(350),
});

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  const authResult = await authorizeTokenFeature(request, env, {
    requiredProducts: ['tenure_extras'],
    tokenCost: 1,
    resourceName: 'cover_letter',
  });
  if (!authResult.success) return authResult.response;
  const { newTokenBalance } = authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err('Invalid JSON', 400);
  }

  const v = RequestSchema.safeParse(body);
  if (!v.success) return err('Invalid request', 400, v.error.errors);

  const req = v.data;

  // Check Fireworks API key
  const apiKey = env.FIREWORKS_API_KEY;
  if (!apiKey) return err('API key not configured', 500);

  // Resolve model for cover letter generation
  const modelConfig = resolveModelForFeature('cover_letter');
  if (!modelConfig) {
    return err('No model configured for cover_letter feature', 500);
  }

  const recentExp = req.experiences
    .slice(0, 2)
    .map((e) => `${e.title} at ${e.company}: ${e.bullets.slice(0, 2).join('; ')}`)
    .join('\n');

  const toneInstruction = {
    professional: 'Formal and confident. Use complete sentences. No slang.',
    conversational: 'Warm and direct. First person. Avoid stiff corporate language.',
    enthusiastic: 'Energetic and genuine. Show real excitement for the role and company.',
  }[req.tone];

  const prompt = `Write a cover letter for the following job application.

JOB: ${req.jobTitle} at ${req.company}
APPLICANT: ${req.applicantName}
TONE: ${toneInstruction}
MAX WORDS: ${req.maxWords}

JOB DESCRIPTION (key requirements):
${req.jobDescriptionText.slice(0, 1500)}

APPLICANT BACKGROUND:
${req.summary ? 'Summary: ' + req.summary : ''}
Recent Experience:
${recentExp}
Top Skills: ${req.skills.slice(0, 8).join(', ')}

RULES:
1. Address it "Dear Hiring Team," (no specific name — we don't have it)
2. Open with a hook tied to the specific company/role — not "I am writing to apply for..."
3. Paragraph 2: strongest relevant experience with a specific result/metric if possible
4. Paragraph 3: why THIS company specifically (be genuine, not generic)
5. Close with a clear CTA and contact info: ${req.applicantEmail}
6. Do NOT fabricate metrics or achievements that aren't in the background
7. Do NOT use the phrases: "passionate", "rockstar", "dynamic team", "fast-paced", "leverage"
8. Return ONLY the cover letter text — no subject line, no labels, no markdown

Write the cover letter now:`;

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.4,
        maxTokens: 800,
      },
      env
    );

    const text = response.content.trim();
    const wordCount = text.split(/\s+/).length;

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    log.info('Cover letter generated', {
      company: req.company,
      wordCount,
      tokensUsed,
    });

    return new Response(
      JSON.stringify({
        success: true,
        coverLetter: text,
        wordCount,
        tokensUsed,
        tokenBalance: newTokenBalance === -1 ? undefined : newTokenBalance,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    log.error('Cover letter generation failed', error);
    return err('Generation failed', 500);
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

function err(message: string, status: number, details?: unknown): Response {
  return new Response(JSON.stringify({ error: message, ...(details ? { details } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
