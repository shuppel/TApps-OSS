/**
 * Portal Scanner API - Cloudflare Worker
 *
 * Orchestrates 3-level job discovery:
 *   Level 1: ATS API (Greenhouse / Lever / Ashby public APIs - free, fast, structured)
 *   Level 2: WebSearch via SerpAPI (broad discovery fallback)
 *   Level 3: Playwright direct (custom career pages via Cloudflare Browser Rendering)
 *
 * Environment secrets required:
 *   SERP_API_KEY         - SerpAPI key for web search (https://serpapi.com)
 *   BROWSER_RENDERING_* - Cloudflare Browser Rendering binding (for Level 3)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { validateAuth } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Scan');

// ============================================================================
// ENVIRONMENT
// ============================================================================

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  JWT_SECRET: string;
  AUTH_DB: any; // D1Database
  BILLING_DB: any; // D1Database
  SERP_API_KEY?: string;
  // Cloudflare Browser Rendering binding (wrangler.toml: [browser])
  BROWSER?: { fetch: (req: Request) => Promise<Response> };
}

// ============================================================================
// REQUEST SCHEMA
// ============================================================================

const ScanRequestSchema = z.object({
  sessionId: z.string(),
  targetId: z.string(),
  companyName: z.string(),
  portalUrl: z.string().url().optional(),
  portalType: z
    .enum(['greenhouse', 'lever', 'workday', 'ashby', 'custom', 'unknown'])
    .optional()
    .default('unknown'),
  sources: z
    .array(z.enum(['playwright_direct', 'greenhouse_api', 'websearch_broad']))
    .min(1, 'At least one scan source required'),
  dedupeAgainstHistory: z.boolean().default(true),
  maxResults: z.number().int().min(1).max(100).optional().default(50),
  keywords: z.array(z.string()).optional(),
});

type ScanRequest = z.infer<typeof ScanRequestSchema>;

// ============================================================================
// RESPONSE TYPES
// ============================================================================

interface DiscoveredJob {
  id: string;
  scanId: string;
  source: 'playwright_direct' | 'greenhouse_api' | 'websearch_broad';
  externalId?: string;
  title: string;
  company: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  department?: string;
  jobUrl: string;
  jobDescriptionText?: string;
  postedAt?: string;
  discoveredAt: string;
  dedupeKey: string;
  evaluated: false;
  addedToPipeline: false;
}

interface ScanSession {
  id: string;
  targetId: string;
  status: 'completed' | 'partial' | 'failed';
  sources: string[];
  startedAt: string;
  completedAt: string;
  totalDiscovered: number;
  newJobs: number;
  duplicatesSkipped: number;
  errors: { source: string; message: string }[];
  dedupeAgainstHistory: boolean;
}

// ============================================================================
// HELPERS
// ============================================================================

function generateId(): string {
  return crypto.randomUUID();
}

function generateDedupeKey(company: string, title: string, location?: string): string {
  const normalized = `${company.toLowerCase()}_${title.toLowerCase()}_${(location || 'none').toLowerCase()}`;
  return normalized.replace(/[^a-z0-9_]/g, '');
}

function normalizeLocationType(text: string): 'remote' | 'hybrid' | 'onsite' | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('remote')) return 'remote';
  if (lower.includes('hybrid')) return 'hybrid';
  if (lower.includes('onsite') || lower.includes('on-site') || lower.includes('in-office'))
    return 'onsite';
  return undefined;
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const startTime = Date.now();

  // Auth only - job search is FREE (no token cost)
  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;
  const { auth } = authResult;

  // Parse request
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON in request body', 'VALIDATION_ERROR', 400);
  }

  const validation = ScanRequestSchema.safeParse(body);
  if (!validation.success) {
    return jsonError('Invalid request', 'VALIDATION_ERROR', 400, validation.error.errors);
  }

  const scanReq = validation.data;

  const errors: { source: string; message: string }[] = [];
  const allJobs: DiscoveredJob[] = [];

  // -------------------------------------------------------------------------
  // Run each requested source
  // -------------------------------------------------------------------------

  for (const source of scanReq.sources) {
    try {
      let jobs: DiscoveredJob[] = [];

      if (source === 'greenhouse_api') {
        jobs = await scanATSApi(scanReq, source);
      } else if (source === 'websearch_broad') {
        if (!env.SERP_API_KEY) {
          errors.push({ source, message: 'SERP_API_KEY not configured' });
          log.warn('SERP_API_KEY not set - skipping websearch_broad');
          continue;
        }
        jobs = await scanWebSearch(scanReq, env.SERP_API_KEY);
      } else if (source === 'playwright_direct') {
        if (!env.BROWSER) {
          errors.push({ source, message: 'Browser Rendering binding not configured' });
          log.warn('BROWSER binding not set - skipping playwright_direct');
          continue;
        }
        jobs = await scanPlaywrightDirect(scanReq, env.BROWSER);
      }

      allJobs.push(...jobs);
      log.info(`Source ${source} found ${jobs.length} jobs`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      errors.push({ source, message });
      log.error(`Source ${source} failed`, err);
    }
  }

  // Deduplicate by dedupeKey within this scan
  const seen = new Set<string>();
  const deduped: DiscoveredJob[] = [];
  let duplicatesSkipped = 0;

  for (const job of allJobs) {
    if (seen.has(job.dedupeKey)) {
      duplicatesSkipped++;
    } else {
      seen.add(job.dedupeKey);
      deduped.push(job);
    }
  }

  // Apply maxResults cap
  const finalJobs = deduped.slice(0, scanReq.maxResults);

  // -------------------------------------------------------------------------
  // Persist jobs to D1 apply_jobs — skip existing dedupe_key per user
  // -------------------------------------------------------------------------
  let persistedCount = 0;
  let crossHistoryDupes = 0;

  if (finalJobs.length > 0) {
    // Load existing dedupe_keys for this user to detect cross-session dupes
    const existingKeys = await env.BILLING_DB.prepare(
      `SELECT dedupe_key FROM apply_jobs WHERE user_id = ?`
    )
      .bind(auth.userId)
      .all();

    const existingKeySet = new Set<string>(
      (existingKeys.results || []).map((r: any) => r.dedupe_key as string)
    );

    const now = Date.now();
    for (const job of finalJobs) {
      if (scanReq.dedupeAgainstHistory && existingKeySet.has(job.dedupeKey)) {
        crossHistoryDupes++;
        continue;
      }
      try {
        await env.BILLING_DB.prepare(
          `INSERT OR IGNORE INTO apply_jobs
           (id, user_id, scan_session_id, source, external_id, title, company,
            location, location_type, department, job_url, job_description_text,
            posted_at, dedupe_key, evaluated, added_to_pipeline,
            is_bookmarked, is_dismissed, discovered_at, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,0,0,?,?)`
        )
          .bind(
            job.id,
            auth.userId,
            scanReq.sessionId,
            job.source,
            job.externalId ?? null,
            job.title,
            job.company,
            job.location ?? null,
            job.locationType ?? null,
            job.department ?? null,
            job.jobUrl,
            job.jobDescriptionText ?? null,
            job.postedAt ? new Date(job.postedAt).getTime() : null,
            job.dedupeKey,
            now,
            now
          )
          .run();
        persistedCount++;
      } catch (err) {
        log.warn('Failed to persist job', { jobId: job.id, err });
      }
    }

    log.info('Jobs persisted to D1', { persistedCount, crossHistoryDupes });
  }

  const session: ScanSession = {
    id: scanReq.sessionId,
    targetId: scanReq.targetId,
    status:
      errors.length === scanReq.sources.length
        ? 'failed'
        : errors.length > 0
          ? 'partial'
          : 'completed',
    sources: scanReq.sources,
    startedAt: new Date(startTime).toISOString(),
    completedAt: new Date().toISOString(),
    totalDiscovered: allJobs.length,
    newJobs: persistedCount,
    duplicatesSkipped: duplicatesSkipped + crossHistoryDupes,
    errors,
    dedupeAgainstHistory: scanReq.dedupeAgainstHistory,
  };

  log.info('Scan completed', {
    sessionId: session.id,
    totalDiscovered: session.totalDiscovered,
    newJobs: session.newJobs,
    duplicatesSkipped: session.duplicatesSkipped,
    errors: errors.length,
  });

  return new Response(
    JSON.stringify({
      success: true,
      session,
      jobs: finalJobs,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

// ============================================================================
// LEVEL 1: ATS API  (Greenhouse, Lever, Ashby - all free public APIs)
// ============================================================================

async function scanATSApi(req: ScanRequest, source: 'greenhouse_api'): Promise<DiscoveredJob[]> {
  const { portalUrl, companyName, portalType } = req;

  // Auto-detect endpoint from URL or portal type
  const apiEndpoint = resolveATSEndpoint(portalUrl, portalType, companyName);

  if (!apiEndpoint) {
    log.warn('Could not resolve ATS API endpoint', { companyName, portalType, portalUrl });
    return [];
  }

  log.info('Fetching ATS API', { endpoint: apiEndpoint, portalType });

  if (apiEndpoint.type === 'greenhouse') {
    return fetchGreenhouseJobs(apiEndpoint.url, req.sessionId, companyName, source);
  } else if (apiEndpoint.type === 'lever') {
    return fetchLeverJobs(apiEndpoint.url, req.sessionId, companyName, source);
  } else if (apiEndpoint.type === 'ashby') {
    return fetchAshbyJobs(apiEndpoint.url, req.sessionId, companyName, source);
  }

  return [];
}

function resolveATSEndpoint(
  portalUrl: string | undefined,
  portalType: string,
  companyName: string
): { type: 'greenhouse' | 'lever' | 'ashby'; url: string } | null {
  // From explicit URL pattern
  if (portalUrl) {
    const lower = portalUrl.toLowerCase();

    const ghMatch = lower.match(/boards\.greenhouse\.io\/([^/?]+)/);
    if (ghMatch) {
      return {
        type: 'greenhouse',
        url: `https://boards-api.greenhouse.io/v1/boards/${ghMatch[1]}/jobs?content=true`,
      };
    }

    const leverMatch = lower.match(/jobs\.lever\.co\/([^/?]+)/);
    if (leverMatch) {
      return { type: 'lever', url: `https://api.lever.co/v0/postings/${leverMatch[1]}?mode=json` };
    }

    const ashbyMatch = lower.match(/jobs\.ashbyhq\.com\/([^/?]+)/);
    if (ashbyMatch) {
      return { type: 'ashby', url: `https://jobs.ashbyhq.com/api/non-user-graphql` };
    }
  }

  // From portal type + company slug (best-effort)
  const slug = companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (portalType === 'greenhouse') {
    return {
      type: 'greenhouse',
      url: `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
    };
  }
  if (portalType === 'lever') {
    return { type: 'lever', url: `https://api.lever.co/v0/postings/${slug}?mode=json` };
  }

  return null;
}

async function fetchGreenhouseJobs(
  apiUrl: string,
  scanId: string,
  companyName: string,
  source: 'greenhouse_api'
): Promise<DiscoveredJob[]> {
  const res = await fetch(apiUrl, {
    headers: { Accept: 'application/json', 'User-Agent': 'TACo-JobScanner/1.0' },
  });

  if (!res.ok) {
    throw new Error(`Greenhouse API responded ${res.status}: ${res.statusText}`);
  }

  const data = (await res.json()) as { jobs?: any[] };
  const rawJobs = data.jobs || [];

  return rawJobs.map((j): DiscoveredJob => {
    const location = j.location?.name || j.offices?.[0]?.name || '';
    return {
      id: generateId(),
      scanId,
      source,
      externalId: String(j.id),
      title: j.title || 'Unknown Title',
      company: companyName,
      location: location || undefined,
      locationType: normalizeLocationType(location),
      department: j.departments?.[0]?.name || undefined,
      jobUrl: j.absolute_url || `https://boards.greenhouse.io/jobs/${j.id}`,
      jobDescriptionText: j.content ? stripHtml(j.content) : undefined,
      postedAt: j.updated_at || undefined,
      discoveredAt: new Date().toISOString(),
      dedupeKey: generateDedupeKey(companyName, j.title || '', location),
      evaluated: false,
      addedToPipeline: false,
    };
  });
}

async function fetchLeverJobs(
  apiUrl: string,
  scanId: string,
  companyName: string,
  source: 'greenhouse_api'
): Promise<DiscoveredJob[]> {
  const res = await fetch(apiUrl, {
    headers: { Accept: 'application/json', 'User-Agent': 'TACo-JobScanner/1.0' },
  });

  if (!res.ok) {
    throw new Error(`Lever API responded ${res.status}: ${res.statusText}`);
  }

  const rawJobs = (await res.json()) as any[];

  return rawJobs.map((j): DiscoveredJob => {
    const locationStr = j.categories?.location || j.workplaceType || '';
    return {
      id: generateId(),
      scanId,
      source,
      externalId: j.id,
      title: j.text || 'Unknown Title',
      company: j.company || companyName,
      location: locationStr || undefined,
      locationType: normalizeLocationType(j.workplaceType || locationStr),
      department: j.categories?.department || j.categories?.team || undefined,
      jobUrl: j.hostedUrl || `https://jobs.lever.co/${j.id}`,
      jobDescriptionText: j.description ? stripHtml(j.description) : undefined,
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
      discoveredAt: new Date().toISOString(),
      dedupeKey: generateDedupeKey(companyName, j.text || '', locationStr),
      evaluated: false,
      addedToPipeline: false,
    };
  });
}

async function fetchAshbyJobs(
  _apiUrl: string,
  scanId: string,
  companyName: string,
  source: 'greenhouse_api'
): Promise<DiscoveredJob[]> {
  // Ashby uses a GraphQL endpoint; extract company slug from the URL provided
  const slug = companyName.toLowerCase().replace(/[^a-z0-9-]/g, '-');

  const query = {
    operationName: 'ApiJobBoardWithTeams',
    variables: { organizationHostedJobsPageName: slug },
    query: `query ApiJobBoardWithTeams($organizationHostedJobsPageName: String!) {
      jobBoard: jobBoardWithTeams(organizationHostedJobsPageName: $organizationHostedJobsPageName) {
        teams { name parentTeamName jobs {
          id title isListed locationName employmentType
          secondaryLocations { locationName }
          department { name }
        }}
      }
    }`,
  };

  const res = await fetch('https://jobs.ashbyhq.com/api/non-user-graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'TACo-JobScanner/1.0' },
    body: JSON.stringify(query),
  });

  if (!res.ok) {
    throw new Error(`Ashby API responded ${res.status}`);
  }

  const data = (await res.json()) as any;
  const teams = data?.data?.jobBoard?.teams || [];
  const jobs: DiscoveredJob[] = [];

  for (const team of teams) {
    for (const j of team.jobs || []) {
      if (!j.isListed) continue;
      jobs.push({
        id: generateId(),
        scanId,
        source,
        externalId: j.id,
        title: j.title,
        company: companyName,
        location: j.locationName || undefined,
        locationType: normalizeLocationType(j.locationName || ''),
        department: j.department?.name || team.name || undefined,
        jobUrl: `https://jobs.ashbyhq.com/${slug}/${j.id}`,
        discoveredAt: new Date().toISOString(),
        dedupeKey: generateDedupeKey(companyName, j.title, j.locationName),
        evaluated: false,
        addedToPipeline: false,
      });
    }
  }

  return jobs;
}

// ============================================================================
// LEVEL 2: WEB SEARCH via SerpAPI
// ============================================================================

async function scanWebSearch(req: ScanRequest, serpApiKey: string): Promise<DiscoveredJob[]> {
  const { companyName, keywords } = req;

  // Build search query targeting company careers pages
  const keywordStr = keywords?.length ? ` ${keywords.join(' ')}` : '';
  const query = `site:${companyName.toLowerCase().replace(/\s+/g, '')}.com/careers OR site:${companyName.toLowerCase().replace(/\s+/g, '')}.com/jobs${keywordStr}`;

  const serpUrl = new URL('https://serpapi.com/search.json');
  serpUrl.searchParams.set('q', query);
  serpUrl.searchParams.set('engine', 'google');
  serpUrl.searchParams.set('api_key', serpApiKey);
  serpUrl.searchParams.set('num', '20');
  serpUrl.searchParams.set('gl', 'us');
  serpUrl.searchParams.set('hl', 'en');

  log.info('WebSearch query', { query });

  const res = await fetch(serpUrl.toString());

  if (!res.ok) {
    throw new Error(`SerpAPI responded ${res.status}: ${res.statusText}`);
  }

  const data = (await res.json()) as { organic_results?: any[]; error?: string };

  if (data.error) {
    throw new Error(`SerpAPI error: ${data.error}`);
  }

  const results = data.organic_results || [];
  const jobs: DiscoveredJob[] = [];

  for (const result of results) {
    // Filter to likely job postings
    const url: string = result.link || '';
    const title: string = result.title || '';
    const snippet: string = result.snippet || '';

    if (!url || !title) continue;

    // Skip if doesn't look like a job posting
    const looksLikeJob = /job|position|role|opening|career|engineer|manager|director|analyst/i.test(
      title + ' ' + snippet
    );
    if (!looksLikeJob) continue;

    jobs.push({
      id: generateId(),
      scanId: req.sessionId,
      source: 'websearch_broad',
      title: extractJobTitle(title, companyName),
      company: companyName,
      location: extractLocation(snippet) || undefined,
      locationType: normalizeLocationType(snippet),
      jobUrl: url,
      jobDescriptionText: snippet || undefined,
      discoveredAt: new Date().toISOString(),
      dedupeKey: generateDedupeKey(
        companyName,
        extractJobTitle(title, companyName),
        extractLocation(snippet)
      ),
      evaluated: false,
      addedToPipeline: false,
    });
  }

  return jobs;
}

function extractJobTitle(searchTitle: string, companyName: string): string {
  // Strip company name and common suffixes from search result titles
  return (
    searchTitle
      .replace(new RegExp(`\\s*[-|]\\s*${companyName}.*$`, 'i'), '')
      .replace(/\s*[-|]\s*(Jobs|Careers|Job Board).*$/i, '')
      .trim() || searchTitle
  );
}

function extractLocation(text: string): string {
  // Look for common location patterns in snippet text
  const patterns = [
    /(?:in|at)\s+([A-Z][a-z]+(?:,\s*[A-Z]{2})?)/,
    /([A-Z][a-z]+,\s*[A-Z]{2})/,
    /(Remote|Hybrid|Onsite|On-site)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1];
  }
  return '';
}

// ============================================================================
// LEVEL 3: PLAYWRIGHT DIRECT via Cloudflare Browser Rendering
// ============================================================================

async function scanPlaywrightDirect(
  req: ScanRequest,
  browser: { fetch: (req: Request) => Promise<Response> }
): Promise<DiscoveredJob[]> {
  if (!req.portalUrl) {
    throw new Error('portalUrl required for playwright_direct scanning');
  }

  log.info('Playwright direct scan', { url: req.portalUrl });

  // Cloudflare Browser Rendering: fetch the rendered page HTML
  const browserReq = new Request(req.portalUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; TACo-JobScanner/1.0)',
    },
  });

  const rendered = await browser.fetch(browserReq);

  if (!rendered.ok) {
    throw new Error(`Browser rendering failed: ${rendered.status} ${rendered.statusText}`);
  }

  const html = await rendered.text();

  // Parse job listings from common patterns in rendered HTML
  return parseJobsFromHtml(html, req.portalUrl, req.sessionId, req.companyName);
}

function parseJobsFromHtml(
  html: string,
  baseUrl: string,
  scanId: string,
  companyName: string
): DiscoveredJob[] {
  const jobs: DiscoveredJob[] = [];

  // Pattern 1: JSON-LD structured data
  const jsonLdMatches = html.matchAll(
    /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const match of jsonLdMatches) {
    try {
      const data = JSON.parse(match[1]);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (item['@type'] === 'JobPosting') {
          jobs.push({
            id: generateId(),
            scanId,
            source: 'playwright_direct',
            title: item.title || 'Unknown',
            company: item.hiringOrganization?.name || companyName,
            location: item.jobLocation?.address?.addressLocality || undefined,
            locationType: item.jobLocationType === 'TELECOMMUTE' ? 'remote' : undefined,
            jobUrl: item.url || baseUrl,
            jobDescriptionText: item.description
              ? stripHtml(item.description).slice(0, 2000)
              : undefined,
            postedAt: item.datePosted || undefined,
            discoveredAt: new Date().toISOString(),
            dedupeKey: generateDedupeKey(
              companyName,
              item.title || '',
              item.jobLocation?.address?.addressLocality || ''
            ),
            evaluated: false,
            addedToPipeline: false,
          });
        }
      }
    } catch {
      // Skip malformed JSON-LD
    }
  }

  if (jobs.length > 0) return jobs;

  // Pattern 2: Common job listing HTML patterns
  // This is a heuristic fallback - real scraping would need site-specific selectors
  const jobLinkPatterns = [
    /<a[^>]+href="([^"]*(?:job|position|career|role)[^"]*)"[^>]*>([^<]{10,100})<\/a>/gi,
    /<h[23][^>]*>([^<]*(?:engineer|manager|director|analyst|developer|designer)[^<]*)<\/h[23]>/gi,
  ];

  for (const pattern of jobLinkPatterns) {
    const matches = html.matchAll(pattern);
    for (const match of matches) {
      const title = (match[2] || match[1] || '').trim();
      const href = match[1] || '';

      if (!title || title.length < 5) continue;

      const fullUrl = href.startsWith('http') ? href : new URL(href, baseUrl).toString();

      jobs.push({
        id: generateId(),
        scanId,
        source: 'playwright_direct',
        title,
        company: companyName,
        jobUrl: fullUrl,
        discoveredAt: new Date().toISOString(),
        dedupeKey: generateDedupeKey(companyName, title, ''),
        evaluated: false,
        addedToPipeline: false,
      });

      if (jobs.length >= 50) break;
    }
    if (jobs.length > 0) break;
  }

  return jobs;
}

// ============================================================================
// DETECT PORTAL TYPE  POST /api/apply/scan/detect
// ============================================================================

export async function onRequestPostDetect(context: { request: Request; env: Env }) {
  // This sub-route is handled by /api/apply/scan/detect.ts
  // This export is a no-op placeholder since Cloudflare routes by file path
  return jsonError('Use /api/apply/scan/detect', 'WRONG_ENDPOINT', 404);
}

// ============================================================================
// UTILITIES
// ============================================================================

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function jsonError(message: string, code: string, status: number, details?: unknown): Response {
  return new Response(JSON.stringify({ error: message, code, ...(details ? { details } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ============================================================================
// CORS PREFLIGHT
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
