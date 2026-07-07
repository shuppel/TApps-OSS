/**
 * Job Analysis API - Deep AI Analysis with MiniMax M2.7
 *
 * POST /api/apply/analyze
 *
 * Performs deep job fit analysis using MiniMax M2.7 via Fireworks.ai.
 * Premium feature requiring TENURE_EXTRAS subscription.
 *
 * Cost: ~$0.002 per job analysis (MiniMax M2.7 pricing)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Analyze');

// Fireworks.ai configuration
const FIREWORKS_API_URL = 'https://api.fireworks.ai/inference/v1/chat/completions';
const MINIMAX_MODEL = 'accounts/fireworks/models/minimax-m2-7b';

// Cost tracking (MiniMax M2.7 ~$0.30 per 1M tokens, ~$0.002 per analysis)
const ANALYSIS_COST_TOKENS = 6; // Estimated token cost per analysis

interface Env {
  JWT_SECRET: string;
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
  FIREWORKS_API_KEY?: string;
}

// Request schema
const AnalyzeRequestSchema = z.object({
  job: z.object({
    id: z.string(),
    title: z.string(),
    company: z.string(),
    description: z.string().optional(),
    descriptionSnippet: z.string().optional(),
    location: z.string().optional(),
    locationType: z.enum(['remote', 'hybrid', 'onsite']).optional(),
    salary: z
      .object({
        min: z.number().optional(),
        max: z.number().optional(),
        currency: z.string().optional(),
        period: z.enum(['yearly', 'monthly', 'hourly']).optional(),
      })
      .optional(),
    employmentType: z.string().optional(),
  }),
});

// Analysis result type
export interface JobAnalysis {
  overallScore: number; // 0-100
  breakdown: {
    skillsMatch: number;
    experienceMatch: number;
    cultureFit: number;
    careerGrowth: number;
    compensationFit: number;
  };
  summary: string;
  strengths: string[];
  gaps: string[];
  recommendations: string[];
  keySkills: {
    matched: string[];
    missing: string[];
    suggested: string[];
  };
  redFlags?: string[];
}

/**
 * POST /api/apply/analyze
 */
export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const requestId = crypto.randomUUID();
  const startTime = Date.now();

  try {
    // Parse request
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON', 400, { requestId });
    }

    const validation = AnalyzeRequestSchema.safeParse(body);
    if (!validation.success) {
      return errorResponse('Invalid request', 400, { errors: validation.error.errors, requestId });
    }

    const { job } = validation.data;

    // Check auth and premium subscription (TENURE_EXTRAS required)
    const authResult = await authorizeTokenFeature(request, env, {
      requiredProducts: ['tenure_extras'],
      tokenCost: 0, // Check auth only, charge later
      resourceName: 'job_analysis',
    });
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Check if Fireworks API key is configured
    if (!env.FIREWORKS_API_KEY) {
      log.error('FIREWORKS_API_KEY not configured', { requestId });
      return errorResponse('Analysis service not configured', 503, { requestId });
    }

    // Fetch user resume
    const resumeResult = await env.AUTH_DB.prepare(
      'SELECT parsed_resume FROM user_resumes WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1'
    )
      .bind(auth.userId)
      .first();

    if (!resumeResult?.parsed_resume) {
      return errorResponse(
        'Resume not found. Please upload your resume in the Prepare section.',
        400,
        {
          requestId,
        }
      );
    }

    const userResume = JSON.parse(resumeResult.parsed_resume as string);

    // Now charge tokens for the analysis
    const chargeResult = await authorizeTokenFeature(request, env, {
      requiredProducts: ['tenure_extras'],
      tokenCost: ANALYSIS_COST_TOKENS,
      resourceName: 'job_analysis',
    });
    if (!chargeResult.success) return chargeResult.response;

    // Generate AI analysis
    const analysis = await generateAnalysis(job, userResume, env.FIREWORKS_API_KEY);

    const duration = Date.now() - startTime;
    log.info('Job analysis completed', {
      jobId: job.id,
      userId: auth.userId,
      overallScore: analysis.overallScore,
      duration,
      requestId,
    });

    return new Response(
      JSON.stringify({
        success: true,
        analysis,
        tokenCost: ANALYSIS_COST_TOKENS,
        tokenBalance:
          chargeResult.newTokenBalance === -1 ? undefined : chargeResult.newTokenBalance,
        requestId,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    log.error('Unexpected error in analyze', { error, requestId });
    return errorResponse('Internal server error', 500, { requestId });
  }
}

/**
 * Generate AI analysis using MiniMax M2.7 via Fireworks.ai
 */
async function generateAnalysis(
  job: z.infer<typeof AnalyzeRequestSchema>['job'],
  resume: any,
  apiKey: string
): Promise<JobAnalysis> {
  const jobDescription = job.description || job.descriptionSnippet || '';

  const systemPrompt = `You are an expert career coach and job fit analyst. Analyze the fit between a candidate's resume and a job posting.

Provide a detailed analysis in JSON format with the following structure:
{
  "overallScore": 0-100,
  "breakdown": {
    "skillsMatch": 0-100,
    "experienceMatch": 0-100,
    "cultureFit": 0-100,
    "careerGrowth": 0-100,
    "compensationFit": 0-100
  },
  "summary": "2-3 sentence overview of the fit",
  "strengths": ["list of 3-5 candidate strengths for this role"],
  "gaps": ["list of 2-4 gaps or areas for improvement"],
  "recommendations": ["3-5 actionable recommendations for the candidate"],
  "keySkills": {
    "matched": ["skills the candidate has that match requirements"],
    "missing": ["required skills the candidate lacks"],
    "suggested": ["skills that would improve candidacy"]
  },
  "redFlags": ["optional: any concerns about the role or fit"]
}

Be honest but constructive. Scores should reflect realistic fit, not inflated numbers.`;

  const userPrompt = `JOB POSTING:
Title: ${job.title}
Company: ${job.company}
Location: ${job.location || 'Not specified'} (${job.locationType || 'unspecified'})
Employment Type: ${job.employmentType || 'Not specified'}
Salary: ${job.salary ? `$${job.salary.min || '?'}-${job.salary.max || '?'} ${job.salary.period || 'yearly'}` : 'Not specified'}

Description:
${jobDescription.slice(0, 3000)}

CANDIDATE RESUME:
Name: ${resume.name || 'Not specified'}
Target Title: ${resume.target_title || 'Not specified'}

Skills: ${(resume.skills || []).join(', ')}

Experience:
${(resume.experiences || [])
  .map(
    (exp: any) =>
      `- ${exp.title} at ${exp.company} (${exp.start_date || '?'} - ${exp.end_date || 'Present'}): ${exp.description?.slice(0, 200) || 'No description'}`
  )
  .join('\n')}

Education:
${(resume.education || []).map((edu: any) => `- ${edu.degree} from ${edu.institution}`).join('\n')}

Target Salary: ${resume.target_salary ? `$${resume.target_salary}` : 'Not specified'}
Preferred Location: ${resume.preferred_location || 'Not specified'}
Remote Preference: ${resume.remote_preference || 'flexible'}

Analyze this job fit and return ONLY valid JSON.`;

  const response = await fetch(FIREWORKS_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MINIMAX_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 1500,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    log.error('Fireworks API error', { status: response.status, error: errorText });
    throw new Error(`AI service error: ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: [{ message?: { content?: string } }];
    error?: { message?: string };
  };

  if (data.error) {
    throw new Error(`AI service error: ${data.error.message}`);
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response from AI service');
  }

  // Parse the JSON response
  try {
    const analysis = JSON.parse(content) as JobAnalysis;

    // Validate and normalize scores
    analysis.overallScore = Math.min(100, Math.max(0, Math.round(analysis.overallScore)));
    analysis.breakdown = {
      skillsMatch: Math.min(100, Math.max(0, Math.round(analysis.breakdown?.skillsMatch || 0))),
      experienceMatch: Math.min(
        100,
        Math.max(0, Math.round(analysis.breakdown?.experienceMatch || 0))
      ),
      cultureFit: Math.min(100, Math.max(0, Math.round(analysis.breakdown?.cultureFit || 0))),
      careerGrowth: Math.min(100, Math.max(0, Math.round(analysis.breakdown?.careerGrowth || 0))),
      compensationFit: Math.min(
        100,
        Math.max(0, Math.round(analysis.breakdown?.compensationFit || 0))
      ),
    };

    // Ensure arrays exist
    analysis.strengths = analysis.strengths || [];
    analysis.gaps = analysis.gaps || [];
    analysis.recommendations = analysis.recommendations || [];
    analysis.keySkills = analysis.keySkills || { matched: [], missing: [], suggested: [] };
    analysis.redFlags = analysis.redFlags || [];

    return analysis;
  } catch (parseError) {
    log.error('Failed to parse AI response', { content, error: parseError });
    throw new Error('Failed to parse analysis response');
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

function errorResponse(
  message: string,
  status: number,
  details?: Record<string, unknown>
): Response {
  return new Response(JSON.stringify({ error: message, ...details }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
