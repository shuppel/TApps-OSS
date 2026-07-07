/**
 * Portal Type Detection API
 *
 * POST /api/apply/scan/detect
 *
 * Detects which ATS platform a company uses based on URL patterns.
 * Auth required (subscription check only, no token cost).
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeSubscriptionFeature } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';

const log = createLogger('Apply:Detect');

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

const DetectRequestSchema = z.object({
  url: z.string().url('Must be a valid URL'),
});

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  // Auth check (subscription only, no token cost for detection)
  const authResult = await authorizeSubscriptionFeature(request, env, {
    requiredProducts: ['tenure_extras'],
  });
  if (!authResult.success) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON', 'VALIDATION_ERROR', 400);
  }

  const validation = DetectRequestSchema.safeParse(body);
  if (!validation.success) {
    return jsonError('Invalid request', 'VALIDATION_ERROR', 400, validation.error.errors);
  }

  const { url } = validation.data;
  const result = detectPortalType(url);

  log.info('Portal type detected', { url, ...result });

  return new Response(JSON.stringify(result), {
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

// ============================================================================
// DETECTION LOGIC
// ============================================================================

interface PortalDetectionResult {
  portalType: 'greenhouse' | 'lever' | 'workday' | 'ashby' | 'custom' | 'unknown';
  confidence: number;
  apiAvailable: boolean;
  apiEndpoint?: string;
  boardSlug?: string;
}

function detectPortalType(url: string): PortalDetectionResult {
  const lower = url.toLowerCase();

  // Greenhouse
  const ghMatch = lower.match(/boards\.greenhouse\.io\/([^/?#]+)/);
  if (ghMatch) {
    const slug = ghMatch[1];
    return {
      portalType: 'greenhouse',
      confidence: 1.0,
      apiAvailable: true,
      apiEndpoint: `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
      boardSlug: slug,
    };
  }

  // Lever
  const leverMatch = lower.match(/jobs\.lever\.co\/([^/?#]+)/);
  if (leverMatch) {
    const slug = leverMatch[1];
    return {
      portalType: 'lever',
      confidence: 1.0,
      apiAvailable: true,
      apiEndpoint: `https://api.lever.co/v0/postings/${slug}?mode=json`,
      boardSlug: slug,
    };
  }

  // Ashby
  const ashbyMatch = lower.match(/jobs\.ashbyhq\.com\/([^/?#]+)/);
  if (ashbyMatch) {
    const slug = ashbyMatch[1];
    return {
      portalType: 'ashby',
      confidence: 1.0,
      apiAvailable: true,
      boardSlug: slug,
    };
  }

  // Workday (various subdomain patterns)
  if (
    lower.includes('myworkdayjobs.com') ||
    lower.includes('.workday.com/') ||
    lower.match(/wd\d+\.myworkdayjobs\.com/)
  ) {
    return {
      portalType: 'workday',
      confidence: 0.95,
      apiAvailable: false, // Workday has no public API; requires Playwright
    };
  }

  // iCIMS
  if (lower.includes('icims.com') || lower.includes('.icims.com')) {
    return {
      portalType: 'custom',
      confidence: 0.9,
      apiAvailable: false,
    };
  }

  // SmartRecruiters
  if (lower.includes('smartrecruiters.com')) {
    return {
      portalType: 'custom',
      confidence: 0.9,
      apiAvailable: false,
    };
  }

  // Generic /careers or /jobs path - likely custom
  if (lower.includes('/careers') || lower.includes('/jobs')) {
    return {
      portalType: 'custom',
      confidence: 0.6,
      apiAvailable: false,
    };
  }

  return {
    portalType: 'unknown',
    confidence: 0.3,
    apiAvailable: false,
  };
}

function jsonError(message: string, code: string, status: number, details?: unknown): Response {
  return new Response(JSON.stringify({ error: message, code, ...(details ? { details } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
