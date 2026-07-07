/**
 * Job Search API with Streaming/Progress (Server-Sent Events)
 *
 * Streams results in real-time as each source completes.
 * Shows progress to user while search is happening.
 *
 * POST /api/apply/search/stream
 *
 * Returns Server-Sent Events (SSE) with:
 * - progress: { source: string, status: 'started' | 'complete' | 'error', count?: number }
 * - results: { jobs: JobResult[], total: number, source: string }
 * - complete: { totalResults: number, sources: SourceInfo[] }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { validateAuth } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';
import { calculateMatchScore, extractKeywords } from '../../lib/matching/scoring';

const log = createLogger('Apply:SearchStream');

// ============================================================================
// ENVIRONMENT
// ============================================================================

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  JWT_SECRET: string;
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
  JSEARCH_API_KEY?: string;
  ADZUNA_APP_ID?: string;
  ADZUNA_APP_KEY?: string;
  SERPAPI_KEY?: string;
  SEARCH_CACHE?: KVNamespace;
}

// ============================================================================
// SCHEMAS
// ============================================================================

const SearchRequestSchema = z.object({
  query: z.string().min(1).max(200),
  location: z.string().optional(),
  remoteOnly: z.boolean().optional().default(false),
  datePosted: z.enum(['all', 'today', '3days', 'week', 'month']).optional().default('all'),
  employmentType: z
    .enum(['all', 'fulltime', 'parttime', 'contract', 'intern'])
    .optional()
    .default('all'),
  page: z.number().int().min(1).max(100).optional().default(1),
  pageSize: z.number().int().min(1).max(50).optional().default(20),
});

// ============================================================================
// TYPES
// ============================================================================

interface JobResult {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  description?: string;
  descriptionSnippet?: string;
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
    period?: 'yearly' | 'monthly' | 'hourly';
  };
  jobUrl: string;
  applyUrl?: string;
  source: string;
  postedAt?: string;
  employmentType?: string;
  // Match scoring
  matchScore?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
}

interface SearchRequest {
  query: string;
  location?: string;
  remoteOnly: boolean;
  datePosted: 'all' | 'today' | '3days' | 'week' | 'month';
  employmentType: 'all' | 'fulltime' | 'parttime' | 'contract' | 'intern';
  page: number;
  pageSize: number;
}

interface SourceProgress {
  source: string;
  status: 'started' | 'complete' | 'error' | 'cached';
  count?: number;
  error?: string;
  elapsedMs?: number;
}

// ============================================================================
// TIMEOUT WRAPPER
// ============================================================================

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, name: string): Promise<T> {
  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`${name} timeout after ${timeoutMs}ms`)), timeoutMs);
  });
  return Promise.race([promise, timeout]);
}

// ============================================================================
// HTML STRIPPING UTILITY
// ============================================================================

/**
 * Strip HTML tags and decode entities from text
 */
function stripHtml(html: string | undefined): string {
  if (!html) return '';

  // First decode common HTML entities
  const decoded = html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&#\d+;/g, (match) => {
      try {
        return String.fromCharCode(parseInt(match.replace(/&#(\d+);/, '$1'), 10));
      } catch {
        return match;
      }
    });

  // Then strip HTML tags
  const stripped = decoded.replace(/<[^>]*>/g, ' ');

  // Clean up extra whitespace
  return stripped.replace(/\s+/g, ' ').trim();
}

// ============================================================================
// SIMPLIFIED SEARCH FUNCTIONS (with timeouts)
// ============================================================================

// JSearch with 8s timeout
async function searchJSearchFast(
  req: SearchRequest,
  apiKey: string
): Promise<{ jobs: JobResult[]; error?: string }> {
  const start = Date.now();
  try {
    const url = new URL('https://jsearch.p.rapidapi.com/search');
    url.searchParams.set('query', `${req.query}${req.location ? ` in ${req.location}` : ''}`);
    url.searchParams.set('page', '1');
    url.searchParams.set('num_pages', '2');
    if (req.remoteOnly) url.searchParams.set('remote_jobs_only', 'true');

    const res = await withTimeout(
      fetch(url.toString(), {
        headers: {
          'X-RapidAPI-Key': apiKey,
          'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
        },
      }),
      8000,
      'JSearch'
    );

    if (!res.ok) return { jobs: [], error: `HTTP ${res.status}` };

    const data = (await res.json()) as { data?: Array<Record<string, unknown>> };
    const jobs: JobResult[] = (data.data || []).map((j) => ({
      id: `jsearch_${j.job_id}`,
      title: stripHtml(j.job_title as string),
      company: stripHtml(j.employer_name as string),
      companyLogo: j.employer_logo as string,
      location: [j.job_city, j.job_state].filter(Boolean).join(', ') || undefined,
      locationType: j.job_is_remote ? 'remote' : 'onsite',
      descriptionSnippet: stripHtml(j.job_description as string).slice(0, 200),
      salary: j.job_min_salary
        ? {
            min: j.job_min_salary as number,
            max: j.job_max_salary as number,
            currency: (j.job_salary_currency as string) || 'USD',
            period:
              ((j.job_salary_period as string)?.toLowerCase() as 'yearly' | 'monthly' | 'hourly') ||
              'yearly',
          }
        : undefined,
      jobUrl: (j.job_google_link as string) || (j.job_apply_link as string) || '',
      applyUrl: j.job_apply_link as string,
      source: 'jsearch',
      postedAt: j.job_posted_at_datetime_utc as string,
      employmentType: j.job_employment_type as string,
    }));

    return { jobs };
  } catch (err) {
    return { jobs: [], error: String(err) };
  }
}

// Adzuna with 8s timeout
async function searchAdzunaFast(
  req: SearchRequest,
  appId: string,
  appKey: string
): Promise<{ jobs: JobResult[]; error?: string }> {
  try {
    const url = new URL('https://api.adzuna.com/v1/api/jobs/us/search/1');
    url.searchParams.set('app_id', appId);
    url.searchParams.set('app_key', appKey);
    url.searchParams.set('results_per_page', '30');
    url.searchParams.set('what', req.query);
    if (req.location) url.searchParams.set('where', req.location);

    const res = await withTimeout(fetch(url.toString()), 8000, 'Adzuna');

    if (!res.ok) return { jobs: [], error: `HTTP ${res.status}` };

    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const jobs: JobResult[] = (data.results || []).map((r) => ({
      id: `adzuna_${r.id}`,
      title: stripHtml(r.title as string),
      company:
        stripHtml((r.company as Record<string, unknown>)?.display_name as string) || 'Unknown',
      location: (r.location as Record<string, unknown>)?.display_name as string,
      locationType: req.remoteOnly ? 'remote' : 'onsite',
      descriptionSnippet: stripHtml(r.description as string).slice(0, 200),
      salary: r.salary_min
        ? {
            min: r.salary_min as number,
            max: r.salary_max as number,
            currency: 'USD',
            period: 'yearly',
          }
        : undefined,
      jobUrl: r.redirect_url as string,
      source: 'adzuna',
      postedAt: r.created_at as string,
    }));

    return { jobs };
  } catch (err) {
    return { jobs: [], error: String(err) };
  }
}

// RemoteOK with 5s timeout
async function searchRemoteOKFast(
  req: SearchRequest
): Promise<{ jobs: JobResult[]; error?: string }> {
  try {
    const res = await withTimeout(
      fetch('https://remoteok.com/api?tag=' + encodeURIComponent(req.query.split(' ')[0])),
      5000,
      'RemoteOK'
    );

    if (!res.ok) return { jobs: [], error: `HTTP ${res.status}` };

    const data = (await res.json()) as Array<Record<string, unknown>>;
    // First item is usually metadata
    const jobs: JobResult[] = data.slice(1).map((j) => ({
      id: `remoteok_${j.id}`,
      title: stripHtml(j.position as string),
      company: stripHtml(j.company as string),
      companyLogo: j.logo as string,
      location: 'Remote',
      locationType: 'remote',
      descriptionSnippet: stripHtml(j.description as string).slice(0, 200),
      jobUrl: j.url as string,
      source: 'remoteok',
      postedAt: new Date((j.date as string) || Date.now()).toISOString(),
    }));

    return { jobs: jobs.slice(0, 20) };
  } catch (err) {
    return { jobs: [], error: String(err) };
  }
}

// Greenhouse ATS with 6s timeout
async function searchGreenhouseFast(
  req: SearchRequest
): Promise<{ jobs: JobResult[]; error?: string }> {
  const BOARDS = [
    'airbnb',
    'stripe',
    'openai',
    'figma',
    'notion',
    'linear',
    'vercel',
    'supabase',
    'planetscale',
  ];
  const allJobs: JobResult[] = [];

  try {
    const promises = BOARDS.slice(0, 5).map(async (board) => {
      try {
        const res = await withTimeout(
          fetch(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs`),
          3000,
          `Greenhouse-${board}`
        );
        if (!res.ok) return [];

        const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
        const queryLower = req.query.toLowerCase();

        return (data.jobs || [])
          .filter((j) => (j.title as string)?.toLowerCase().includes(queryLower))
          .map((j) => ({
            id: `greenhouse_${board}_${j.id}`,
            title: stripHtml(j.title as string),
            company: stripHtml(board.charAt(0).toUpperCase() + board.slice(1)),
            location: (j.location as Record<string, unknown>)?.name as string,
            locationType: (req.remoteOnly ? 'remote' : 'onsite') as 'remote' | 'onsite',
            jobUrl: j.absolute_url as string,
            source: 'greenhouse',
            postedAt: new Date().toISOString(),
          }));
      } catch {
        return [];
      }
    });

    const results = await Promise.all(promises);
    results.forEach((jobs) => allJobs.push(...jobs));
    return { jobs: allJobs.slice(0, 15) };
  } catch (err) {
    return { jobs: [], error: String(err) };
  }
}

// Lever ATS with 6s timeout
async function searchLeverFast(req: SearchRequest): Promise<{ jobs: JobResult[]; error?: string }> {
  const COMPANIES = ['netflix', 'spotify', 'cloudflare', 'gitlab', 'docker', 'figma', 'notion'];
  const allJobs: JobResult[] = [];

  try {
    const promises = COMPANIES.slice(0, 5).map(async (company) => {
      try {
        const res = await withTimeout(
          fetch(`https://api.lever.co/v0/postings/${company}?mode=json`),
          3000,
          `Lever-${company}`
        );
        if (!res.ok) return [];

        const data = (await res.json()) as Array<Record<string, unknown>>;
        const queryLower = req.query.toLowerCase();

        return data
          .filter((j) => (j.text as string)?.toLowerCase().includes(queryLower))
          .map((j) => ({
            id: `lever_${company}_${j.id}`,
            title: stripHtml(j.text as string),
            company: stripHtml(company.charAt(0).toUpperCase() + company.slice(1)),
            location: (j.categories as Record<string, unknown>)?.location as string,
            locationType: ((j.categories as Record<string, unknown>)?.commitment === 'Remote'
              ? 'remote'
              : 'onsite') as 'remote' | 'onsite',
            jobUrl: j.applyUrl as string,
            source: 'lever',
            postedAt: new Date().toISOString(),
          }));
      } catch {
        return [];
      }
    });

    const results = await Promise.all(promises);
    results.forEach((jobs) => allJobs.push(...jobs));
    return { jobs: allJobs.slice(0, 15) };
  } catch (err) {
    return { jobs: [], error: String(err) };
  }
}

// Ashby ATS with 6s timeout
async function searchAshbyFast(req: SearchRequest): Promise<{ jobs: JobResult[]; error?: string }> {
  const COMPANIES = ['ramp', 'mercury', 'deel', 'linear', 'vercel', 'supabase'];
  const allJobs: JobResult[] = [];

  try {
    const promises = COMPANIES.slice(0, 4).map(async (company) => {
      try {
        const res = await withTimeout(
          fetch('https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobBoardWithTeams', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              operationName: 'ApiJobBoardWithTeams',
              variables: { organizationHostedJobsPageName: company },
              query:
                'query ApiJobBoardWithTeams($organizationHostedJobsPageName: String!) { jobBoard: jobBoardWithTeams(organizationHostedJobsPageName: $organizationHostedJobsPageName) { teams { id name jobs { id title locationName isRemote employmentType publishedDate } } } }',
            }),
          }),
          3000,
          `Ashby-${company}`
        );
        if (!res.ok) return [];

        const data = (await res.json()) as {
          data?: { jobBoard?: { teams?: Array<{ jobs?: Array<Record<string, unknown>> }> } };
        };
        const queryLower = req.query.toLowerCase();
        const teams = data?.data?.jobBoard?.teams || [];
        const jobs: JobResult[] = [];

        for (const team of teams) {
          for (const job of team.jobs || []) {
            if ((job.title as string)?.toLowerCase().includes(queryLower)) {
              jobs.push({
                id: `ashby_${company}_${job.id}`,
                title: stripHtml(job.title as string),
                company: stripHtml(company.charAt(0).toUpperCase() + company.slice(1)),
                location: job.locationName as string,
                locationType: job.isRemote ? 'remote' : 'onsite',
                jobUrl: `https://jobs.ashbyhq.com/${company}/${job.id}`,
                source: 'ashby',
                postedAt: job.publishedDate as string,
              });
            }
          }
        }
        return jobs;
      } catch {
        return [];
      }
    });

    const results = await Promise.all(promises);
    results.forEach((jobs) => allJobs.push(...jobs));
    return { jobs: allJobs.slice(0, 15) };
  } catch (err) {
    return { jobs: [], error: String(err) };
  }
}

// ============================================================================
// STREAMING HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  // Auth required
  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;

  // Parse request
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400 });
  }

  const validation = SearchRequestSchema.safeParse(body);
  if (!validation.success) {
    return new Response(
      JSON.stringify({ error: 'Invalid request', details: validation.error.errors }),
      { status: 400 }
    );
  }

  const req = validation.data;
  log.info('Streaming search started', { query: req.query, location: req.location });

  // Set up SSE stream
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const allJobs: JobResult[] = [];
      const sources: SourceProgress[] = [];
      const startTime = Date.now();

      function send(event: string, data: unknown) {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      }

      function sendProgress(
        source: string,
        status: SourceProgress['status'],
        count?: number,
        error?: string
      ) {
        const progress: SourceProgress = {
          source,
          status,
          count,
          error,
          elapsedMs: Date.now() - startTime,
        };
        sources.push(progress);
        send('progress', progress);
      }

      // Start all searches in parallel with immediate progress updates
      const searchPromises: Promise<void>[] = [];

      // JSearch
      if (env.JSEARCH_API_KEY) {
        sendProgress('jsearch', 'started');
        searchPromises.push(
          searchJSearchFast(req, env.JSEARCH_API_KEY).then((result) => {
            allJobs.push(...result.jobs);
            send('results', { jobs: result.jobs, total: result.jobs.length, source: 'jsearch' });
            sendProgress(
              'jsearch',
              result.error ? 'error' : 'complete',
              result.jobs.length,
              result.error
            );
          })
        );
      }

      // Adzuna
      if (env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY) {
        sendProgress('adzuna', 'started');
        searchPromises.push(
          searchAdzunaFast(req, env.ADZUNA_APP_ID, env.ADZUNA_APP_KEY).then((result) => {
            allJobs.push(...result.jobs);
            send('results', { jobs: result.jobs, total: result.jobs.length, source: 'adzuna' });
            sendProgress(
              'adzuna',
              result.error ? 'error' : 'complete',
              result.jobs.length,
              result.error
            );
          })
        );
      }

      // RemoteOK (fast, free)
      if (req.remoteOnly || !req.location || req.location.toLowerCase().includes('remote')) {
        sendProgress('remoteok', 'started');
        searchPromises.push(
          searchRemoteOKFast(req).then((result) => {
            allJobs.push(...result.jobs);
            send('results', { jobs: result.jobs, total: result.jobs.length, source: 'remoteok' });
            sendProgress(
              'remoteok',
              result.error ? 'error' : 'complete',
              result.jobs.length,
              result.error
            );
          })
        );
      }

      // Greenhouse ATS (free, fast)
      sendProgress('greenhouse', 'started');
      searchPromises.push(
        searchGreenhouseFast(req).then((result) => {
          allJobs.push(...result.jobs);
          send('results', { jobs: result.jobs, total: result.jobs.length, source: 'greenhouse' });
          sendProgress(
            'greenhouse',
            result.error ? 'error' : 'complete',
            result.jobs.length,
            result.error
          );
        })
      );

      // Lever ATS (free, fast)
      sendProgress('lever', 'started');
      searchPromises.push(
        searchLeverFast(req).then((result) => {
          allJobs.push(...result.jobs);
          send('results', { jobs: result.jobs, total: result.jobs.length, source: 'lever' });
          sendProgress(
            'lever',
            result.error ? 'error' : 'complete',
            result.jobs.length,
            result.error
          );
        })
      );

      // Ashby ATS (free, fast)
      sendProgress('ashby', 'started');
      searchPromises.push(
        searchAshbyFast(req).then((result) => {
          allJobs.push(...result.jobs);
          send('results', { jobs: result.jobs, total: result.jobs.length, source: 'ashby' });
          sendProgress(
            'ashby',
            result.error ? 'error' : 'complete',
            result.jobs.length,
            result.error
          );
        })
      );

      // Wait for all searches with overall timeout
      Promise.race([
        Promise.allSettled(searchPromises),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Overall timeout')), 30000)),
      ])
        .then(async () => {
          // Deduplicate
          const seen = new Set<string>();
          const deduped: JobResult[] = [];
          for (const job of allJobs) {
            const key = `${job.title.toLowerCase()}_${job.company.toLowerCase()}`;
            if (!seen.has(key)) {
              seen.add(key);
              deduped.push(job);
            }
          }

          // Fetch user resume for match scoring
          let userResume = null;
          const userId = authResult.auth.userId;
          try {
            const resumeResult = await env.AUTH_DB.prepare(
              'SELECT parsed_resume FROM user_resumes WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1'
            )
              .bind(userId)
              .first();
            if (resumeResult?.parsed_resume) {
              userResume = JSON.parse(resumeResult.parsed_resume as string);
            }
          } catch (e) {
            log.warn('Failed to fetch resume for match scoring', e);
          }

          // Calculate match scores if we have a resume
          const jobsWithScores = deduped.map((job) => {
            if (!userResume) return job;

            const matchResult = calculateMatchScore(
              {
                userId: userId || '',
                skills: userResume.skills || [],
                experience: userResume.experiences || [],
                targetSalary: userResume.target_salary,
                preferredLocation: userResume.preferred_location,
                remotePreference: userResume.remote_preference || 'flexible',
              },
              {
                id: job.id,
                title: job.title,
                company: job.company,
                description: job.description || '',
                location: job.location,
                locationType: job.locationType,
                salary: job.salary,
              }
            );

            return {
              ...job,
              matchScore: matchResult.overallScore,
              matchedSkills: matchResult.matchedSkills,
              missingSkills: matchResult.missingSkills,
            };
          });

          // Sort by match score (descending) if available, otherwise by date
          jobsWithScores.sort((a, b) => {
            if (a.matchScore !== undefined && b.matchScore !== undefined) {
              return b.matchScore - a.matchScore;
            }
            if (a.postedAt && b.postedAt) {
              return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
            }
            return 0;
          });

          // Proper pagination
          const start = (req.page - 1) * req.pageSize;
          const paginated = jobsWithScores.slice(start, start + req.pageSize);

          send('complete', {
            totalResults: deduped.length,
            jobs: paginated,
            page: req.page,
            pageSize: req.pageSize,
            sources,
            elapsedMs: Date.now() - startTime,
          });

          controller.close();
        })
        .catch((err) => {
          send('error', { message: String(err) });
          controller.close();
        });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

// CORS preflight
export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
