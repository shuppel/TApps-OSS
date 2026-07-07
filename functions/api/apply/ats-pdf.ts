/**
 * ATS PDF Generation API - Cloudflare Worker
 *
 * POST /api/apply/ats-pdf
 *
 * Generates an ATS-optimized PDF resume framed by a given archetype.
 * Uses Fireworks AI to reframe the master resume content, then returns
 * structured JSON that the client renders into a PDF using the
 * browser's print API (or a client-side PDF lib).
 *
 * Why JSON-first instead of binary PDF:
 *   - Cloudflare Workers have no native PDF generation
 *   - A separate PDF service (Puppeteer/wkhtmltopdf) is expensive
 *   - The client already has the resume data; we provide the reframed
 *     narrative and ATS-optimized content as structured JSON, and
 *     the frontend renders it into a downloadable PDF.
 *
 * Flow:
 *   1. Auth + token deduction (1 token)
 *   2. Validate request
 *   3. Fireworks AI reframes bullets and summary for target archetype
 *   4. Return structured resume data ready for PDF rendering
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature, getModel } from '../../lib/ai/model-registry';

const log = createLogger('Apply:ATSPDF');

// ============================================================================
// ENVIRONMENT
// ============================================================================

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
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

const ATSPdfRequestSchema = z.object({
  // Target job context
  jobTitle: z.string(),
  company: z.string(),
  jobDescriptionText: z.string().min(50),

  // Master resume
  masterResume: z.object({
    fullName: z.string(),
    email: z.string().email(),
    phone: z.string().optional(),
    location: z.string().optional(),
    linkedIn: z.string().url().optional(),
    summary: z.string().optional(),
    experiences: z.array(ExperienceSchema),
    education: z.array(EducationSchema),
    skills: z.array(z.string()),
    certifications: z.array(z.string()).optional(),
  }),

  // Archetype for framing
  archetype: z
    .enum([
      'ai_platform',
      'agentic_workflows',
      'technical_pm',
      'solutions_architect',
      'fde',
      'transformation_lead',
    ])
    .optional(),

  // Options
  maxPages: z.number().int().min(1).max(3).optional().default(2),
  includeSkillsSummary: z.boolean().optional().default(true),
});

type ATSPdfRequest = z.infer<typeof ATSPdfRequestSchema>;

// ============================================================================
// ARCHETYPE PROFILES
// ============================================================================

const ARCHETYPES: Record<
  string,
  { name: string; toneKeywords: string[]; verbs: string[]; summaryStyle: string }
> = {
  ai_platform: {
    name: 'AI Platform',
    toneKeywords: [
      'AI-native',
      'foundation models',
      'ML infrastructure',
      'production AI',
      'LLM',
      'embeddings',
    ],
    verbs: ['Architected', 'Deployed', 'Scaled', 'Integrated', 'Optimized', 'Productionized'],
    summaryStyle:
      'Focus on AI/ML deployment, infrastructure at scale, and business impact from AI systems.',
  },
  agentic_workflows: {
    name: 'Agentic Workflows',
    toneKeywords: [
      'autonomous agents',
      'orchestration',
      'multi-agent',
      'tool use',
      'reasoning pipelines',
      'agentic',
    ],
    verbs: ['Designed', 'Orchestrated', 'Built', 'Automated', 'Evaluated', 'Shipped'],
    summaryStyle:
      'Emphasize agent design, workflow automation, reliability, and measurable productivity gains.',
  },
  technical_pm: {
    name: 'Technical Product Manager',
    toneKeywords: [
      'product strategy',
      'roadmap',
      'cross-functional',
      'technical requirements',
      'stakeholder alignment',
    ],
    verbs: ['Led', 'Defined', 'Launched', 'Prioritized', 'Delivered', 'Aligned'],
    summaryStyle:
      'Bridge technical depth with product thinking; emphasize shipped products and customer impact.',
  },
  solutions_architect: {
    name: 'Solutions Architect',
    toneKeywords: [
      'solution design',
      'enterprise architecture',
      'integration',
      'cloud',
      'client success',
      'pre-sales',
    ],
    verbs: ['Architected', 'Designed', 'Presented', 'Implemented', 'Consulted', 'Delivered'],
    summaryStyle:
      'Highlight technical breadth, customer-facing design work, and revenue-generating engagements.',
  },
  fde: {
    name: 'Field/Developer Engineer',
    toneKeywords: [
      'developer experience',
      'SDK',
      'API integration',
      'technical enablement',
      'ecosystem',
      'demos',
    ],
    verbs: ['Built', 'Enabled', 'Demonstrated', 'Integrated', 'Documented', 'Supported'],
    summaryStyle: 'Show hands-on technical work, developer advocacy, and external-facing impact.',
  },
  transformation_lead: {
    name: 'Digital Transformation Lead',
    toneKeywords: [
      'digital transformation',
      'change management',
      'modernization',
      'enterprise',
      'adoption',
      'ROI',
    ],
    verbs: ['Transformed', 'Led', 'Modernized', 'Drove', 'Delivered', 'Enabled'],
    summaryStyle:
      'Emphasize large-scale organizational change, executive stakeholder management, and measurable ROI.',
  },
};

// ============================================================================
// MAIN HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const startTime = Date.now();

  // Auth + 1 token
  const authResult = await authorizeTokenFeature(request, env, {
    requiredProducts: ['tenure_extras'],
    tokenCost: 1,
    resourceName: 'ats_pdf',
  });
  if (!authResult.success) return authResult.response;

  const { newTokenBalance } = authResult;

  // Validate request
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON', 'VALIDATION_ERROR', 400);
  }

  const validation = ATSPdfRequestSchema.safeParse(body);
  if (!validation.success) {
    return jsonError('Invalid request', 'VALIDATION_ERROR', 400, validation.error.errors);
  }

  const req = validation.data;

  // Check Fireworks API key is configured
  if (!env.FIREWORKS_API_KEY) {
    return jsonError('Fireworks API key not configured', 'MISSING_API_KEY', 500);
  }

  try {
    const archetype = req.archetype ? ARCHETYPES[req.archetype] : null;

    let totalTokens = 0;

    // Step 1: Reframe summary for archetype + JD
    const { reframedSummary, tokensUsed: summaryTokens } = await reframeSummary(
      env,
      req.masterResume.summary || null,
      req.jobTitle,
      req.company,
      req.jobDescriptionText,
      archetype
    );
    totalTokens += summaryTokens;

    // Step 2: Reframe experience bullets (top 3 roles)
    const reframedExperiences: typeof req.masterResume.experiences = [];
    for (const exp of req.masterResume.experiences.slice(0, 3)) {
      const { bullets, tokensUsed } = await reframeExperience(
        env,
        exp,
        req.jobTitle,
        req.jobDescriptionText,
        archetype
      );
      reframedExperiences.push({ ...exp, bullets });
      totalTokens += tokensUsed;
    }

    // Remaining experiences pass through unchanged
    for (const exp of req.masterResume.experiences.slice(3)) {
      reframedExperiences.push(exp);
    }

    // Step 3: Reorder skills to match JD keywords
    const reorderedSkills = reorderSkillsForJD(
      req.masterResume.skills,
      req.jobDescriptionText,
      archetype
    );

    const processingTime = Date.now() - startTime;

    log.info('ATS PDF content generated', {
      jobTitle: req.jobTitle,
      company: req.company,
      archetype: req.archetype,
      processingTime,
      tokensUsed: totalTokens,
    });

    return new Response(
      JSON.stringify({
        success: true,
        // Structured resume content ready for PDF rendering
        resumeContent: {
          header: {
            fullName: req.masterResume.fullName,
            email: req.masterResume.email,
            phone: req.masterResume.phone,
            location: req.masterResume.location,
            linkedIn: req.masterResume.linkedIn,
          },
          summary: reframedSummary,
          experiences: reframedExperiences,
          education: req.masterResume.education,
          skills: reorderedSkills,
          certifications: req.masterResume.certifications,
        },
        // Metadata
        archetype: req.archetype ? { id: req.archetype, name: archetype?.name } : null,
        targetJob: { title: req.jobTitle, company: req.company },
        processingTime,
        tokensUsed: totalTokens,
        tokenBalance: newTokenBalance === -1 ? 'unlimited' : newTokenBalance,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    log.error('ATS PDF error:', error);
    return jsonError(
      'Failed to generate ATS PDF content',
      'GENERATION_FAILED',
      500,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
}

// ============================================================================
// REFRAMING HELPERS
// ============================================================================

async function reframeSummary(
  env: Env,
  currentSummary: string | null,
  jobTitle: string,
  company: string,
  jobDescription: string,
  archetype: (typeof ARCHETYPES)[string] | null
): Promise<{ reframedSummary: string; tokensUsed: number }> {
  const archetypeInstructions = archetype
    ? `\nARCHETYPE: ${archetype.name}
Style: ${archetype.summaryStyle}
Keywords to weave in: ${archetype.toneKeywords.slice(0, 4).join(', ')}`
    : '';

  const prompt = `You are a professional resume writer. Write a tailored professional summary.

TARGET ROLE: ${jobTitle} at ${company}
${archetypeInstructions}

${currentSummary ? `EXISTING SUMMARY:\n${currentSummary}` : 'No existing summary - write from scratch based on job requirements.'}

JOB DESCRIPTION (key requirements):
${jobDescription.slice(0, 1500)}

RULES:
1. Maximum 3 sentences
2. Lead with years of experience and core strength
3. Include 2-3 keywords from the job description naturally
4. End with value proposition for THIS role
5. No buzzwords like "passionate", "rockstar", "ninja"
6. Do NOT fabricate experience - only reframe what exists

Return ONLY the summary text, no quotes, no labels.`;

  try {
    const modelResult = resolveModelForFeature('resume_mutate') ?? { model: getModel('fireworks-llama-3.1-405b')! };

    const response = await generateCompletion(
      {
        model: modelResult.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        maxTokens: 300,
      },
      env
    );

    const text = response.content.trim();

    return {
      reframedSummary: text || currentSummary || '',
      tokensUsed: (response.usage?.inputTokens ?? 0) + (response.usage?.outputTokens ?? 0),
    };
  } catch (error) {
    log.error('Summary reframe error:', error);
    return { reframedSummary: currentSummary || '', tokensUsed: 0 };
  }
}

async function reframeExperience(
  env: Env,
  experience: {
    id: string;
    company: string;
    title: string;
    dates: string;
    bullets: string[];
    skills?: string[];
  },
  jobTitle: string,
  jobDescription: string,
  archetype: (typeof ARCHETYPES)[string] | null
): Promise<{ bullets: string[]; tokensUsed: number }> {
  if (experience.bullets.length === 0) {
    return { bullets: [], tokensUsed: 0 };
  }

  const archetypeVerbs = archetype ? `Preferred action verbs: ${archetype.verbs.join(', ')}` : '';

  const prompt = `You are a resume writer. Rewrite these experience bullets to better target the role.

CONTEXT:
- Candidate's role: ${experience.title} at ${experience.company}
- Target role: ${jobTitle}
${archetypeVerbs}

ORIGINAL BULLETS:
${experience.bullets.map((b, i) => `${i + 1}. ${b}`).join('\n')}

JOB REQUIREMENTS (key phrases):
${jobDescription.slice(0, 800)}

RULES:
1. NEVER fabricate metrics or achievements that don't exist
2. Reframe language to match job description vocabulary
3. Lead each bullet with a strong action verb
4. Keep bullets concise (1-2 lines max)
5. Preserve all facts; only reword
6. Return same number of bullets as input

Return ONLY a JSON array of strings: ["bullet 1", "bullet 2", ...]`;

  try {
    const modelResult = resolveModelForFeature('resume_mutate') ?? { model: getModel('fireworks-llama-3.1-405b')! };

    const response = await generateCompletion(
      {
        model: modelResult.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        maxTokens: 800,
        jsonMode: true,
      },
      env
    );

    const text = response.content;
    const match = text.match(/\[[\s\S]*\]/);
    const parsed: string[] = match ? JSON.parse(match[0]) : experience.bullets;

    return {
      bullets:
        Array.isArray(parsed) && parsed.length === experience.bullets.length
          ? parsed
          : experience.bullets,
      tokensUsed: (response.usage?.inputTokens ?? 0) + (response.usage?.outputTokens ?? 0),
    };
  } catch (error) {
    log.error('Experience reframe error:', error);
    return { bullets: experience.bullets, tokensUsed: 0 };
  }
}

function reorderSkillsForJD(
  skills: string[],
  jobDescription: string,
  archetype: (typeof ARCHETYPES)[string] | null
): string[] {
  const jdLower = jobDescription.toLowerCase();
  const archetypeKeywords = new Set((archetype?.toneKeywords || []).map((k) => k.toLowerCase()));

  // Score each skill by how relevant it is
  const scored = skills.map((skill) => {
    const skillLower = skill.toLowerCase();
    let score = 0;
    if (jdLower.includes(skillLower)) score += 10;
    if (archetypeKeywords.has(skillLower)) score += 5;
    return { skill, score };
  });

  return scored.sort((a, b) => b.score - a.score).map((s) => s.skill);
}

// ============================================================================
// UTILITIES
// ============================================================================

function jsonError(message: string, code: string, status: number, details?: unknown): Response {
  return new Response(JSON.stringify({ error: message, code, ...(details ? { details } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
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
