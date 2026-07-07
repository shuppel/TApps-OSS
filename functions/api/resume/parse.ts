/**
 * Resume Parser API v2 - Multi-model parallel parsing
 *
 * POST /api/resume/parse
 *
 * Query params:
 *   - mode=parallel|single (default: parallel)
 *
 * Uses Fireworks.ai exclusively with Llama models.
 * Parallel mode splits resume into 5 sections, parses concurrently.
 * Total time: ~3-5s for complete resume parsing.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { authorizeSubscriptionFeature } from '../../lib/auth-middleware';
import { resumeLog } from '../../lib/logger';
import { parseResumeParallel, parseResumeSingle } from '../../lib/ai/parse-resume';
import { resolveModelForFeature } from '../../lib/ai/model-registry';

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  JWT_SECRET: string;
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
  FIREWORKS_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  RESUME_PARSE_MODEL?: string;
}

interface ParseRequest {
  content: string;
  contentType: 'text' | 'pdf' | 'docx';
  fileName?: string;
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  resumeLog.info('Resume parse v2 request received');

  // Auth + billing
  const authResult = await authorizeSubscriptionFeature(request, env, {
    requiredProducts: ['tenure_extras'],
  });

  if (!authResult.success) {
    return authResult.response;
  }

  // Parse query params
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode') ?? 'parallel';

  // Check if model registry has a valid model for resume parsing
  const resolved = resolveModelForFeature('resume_parse', env.RESUME_PARSE_MODEL);
  if (!resolved) {
    return new Response(
      JSON.stringify({
        success: false,
        error: 'No AI model configured for resume parsing. Check FEATURE_MODELS registry.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  resumeLog.info('Using model', {
    model: resolved.resolvedId,
    provider: resolved.model.provider,
    mode,
  });

  try {
    const body: ParseRequest = await request.json();
    const { content } = body;

    if (!content || content.trim().length === 0) {
      return new Response(JSON.stringify({ error: 'Resume content is empty' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (content.length > 50000) {
      return new Response(JSON.stringify({ error: 'Resume content too large (max 50KB)' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // TODO: Handle base64 PDF/DOCX extraction
    const resumeText = content;
    if (content.startsWith('data:')) {
      return new Response(
        JSON.stringify({
          error: 'Binary file parsing not yet implemented. Please paste text instead.',
        }),
        { status: 501, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Non-streaming response
    const result =
      mode === 'parallel'
        ? await parseResumeParallel(resumeText, env)
        : await parseResumeSingle(resumeText, env);

    return new Response(
      JSON.stringify({
        success: result.success,
        parsed: result.parsed,
        keywords: result.keywords,
        extractedText: result.extractedText,
        confidence: result.confidence,
        errors: result.errors,
        model: result.model,
        durationMs: result.totalDurationMs,
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Resume parsing failed';
    resumeLog.error('Parse error:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: message,
        parsed: { experience: [], education: [], skills: [], certifications: [] },
        keywords: { technical: [], soft: [], industry: [], tools: [] },
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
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
