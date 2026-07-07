/**
 * Job Search API - Cloudflare Worker
 *
 * Aggregates job listings from multiple sources for comprehensive coverage.
 *
 * PRIMARY SOURCES (queried in parallel):
 *
 *   Job Aggregators:
 *     1. JSearch API (RapidAPI) - LinkedIn, Indeed, etc. (3 pages)
 *     2. Adzuna API - 3 pages concurrent = ~150 results with salary data
 *     3. RemoteOK API - remote-only listings
 *
 *   ATS Direct APIs (free, searches 10 companies each):
 *     4. Greenhouse - boards.greenhouse.io (Airbnb, Stripe, OpenAI, etc.)
 *     5. Lever - jobs.lever.co (Netflix, Spotify, Cloudflare, etc.)
 *     6. Ashby - jobs.ashbyhq.com (Ramp, Mercury, Deel, etc.)
 *
 * FALLBACK SOURCE (only if < 20 results from primary):
 *     7. SerpAPI - Google Jobs scraping, CACHED to KV for 1 hour
 *
 * Environment:
 *   JSEARCH_API_KEY    - RapidAPI key for JSearch
 *   ADZUNA_APP_ID      - Adzuna app ID (https://developer.adzuna.com)
 *   ADZUNA_APP_KEY     - Adzuna app key
 *   SERPAPI_KEY        - (Optional) SerpAPI key for fallback
 *   SEARCH_CACHE       - (Optional) KV namespace for caching SerpAPI results
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { validateAuth } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Search');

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
  SEARCH_CACHE?: KVNamespace; // Optional KV binding for caching SerpAPI results
}

// ============================================================================
// REQUEST SCHEMA
// ============================================================================

const SearchRequestSchema = z.object({
  query: z.string().min(1, 'Search query is required').max(200),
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

type SearchRequest = z.infer<typeof SearchRequestSchema>;

// ============================================================================
// RESPONSE TYPES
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
  source: 'jsearch' | 'adzuna' | 'remoteok' | 'greenhouse' | 'lever' | 'ashby' | 'serpapi';
  postedAt?: string;
  expiresAt?: string;
  employmentType?: string;
  experienceLevel?: string;
}

interface SearchResponse {
  success: boolean;
  query: string;
  location?: string;
  page: number;
  pageSize: number;
  totalResults: number;
  jobs: JobResult[];
  sources: { name: string; count: number; error?: string }[];
}

// ============================================================================
// JSEARCH API (RapidAPI)
// ============================================================================

async function searchJSearch(
  req: SearchRequest,
  apiKey: string
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  try {
    const url = new URL('https://jsearch.p.rapidapi.com/search');
    url.searchParams.set('query', `${req.query}${req.location ? ` in ${req.location}` : ''}`);
    url.searchParams.set('page', String(req.page));
    // Fetch 3 pages worth of results for better coverage
    url.searchParams.set('num_pages', '3');

    if (req.remoteOnly) {
      url.searchParams.set('remote_jobs_only', 'true');
    }

    if (req.datePosted && req.datePosted !== 'all') {
      const dateMap: Record<string, string> = {
        today: 'today',
        '3days': '3days',
        week: 'week',
        month: 'month',
      };
      url.searchParams.set('date_posted', dateMap[req.datePosted]);
    }

    if (req.employmentType && req.employmentType !== 'all') {
      const typeMap: Record<string, string> = {
        fulltime: 'FULLTIME',
        parttime: 'PARTTIME',
        contract: 'CONTRACTOR',
        intern: 'INTERN',
      };
      url.searchParams.set('employment_types', typeMap[req.employmentType]);
    }

    const res = await fetch(url.toString(), {
      headers: {
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      },
    });

    if (!res.ok) {
      log.warn('JSearch API error', { status: res.status });
      return { jobs: [], total: 0, error: `JSearch API returned ${res.status}` };
    }

    const data = (await res.json()) as {
      status: string;
      data?: Array<{
        job_id: string;
        job_title: string;
        employer_name: string;
        employer_logo?: string;
        job_city?: string;
        job_state?: string;
        job_country?: string;
        job_is_remote?: boolean;
        job_description?: string;
        job_highlights?: { Qualifications?: string[]; Responsibilities?: string[] };
        job_min_salary?: number;
        job_max_salary?: number;
        job_salary_currency?: string;
        job_salary_period?: string;
        job_apply_link?: string;
        job_google_link?: string;
        job_posted_at_datetime_utc?: string;
        job_offer_expiration_datetime_utc?: string;
        job_employment_type?: string;
        job_required_experience?: { required_experience_in_months?: number };
      }>;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      parameters?: any;
    };

    if (!data.data) {
      return { jobs: [], total: 0 };
    }

    const jobs: JobResult[] = data.data.map((j) => {
      const locationParts = [j.job_city, j.job_state, j.job_country].filter(Boolean);
      return {
        id: `jsearch_${j.job_id}`,
        title: j.job_title,
        company: j.employer_name,
        companyLogo: j.employer_logo,
        location: locationParts.length > 0 ? locationParts.join(', ') : undefined,
        locationType: j.job_is_remote ? 'remote' : 'onsite',
        description: j.job_description,
        descriptionSnippet: j.job_description?.slice(0, 300),
        salary:
          j.job_min_salary || j.job_max_salary
            ? {
                min: j.job_min_salary,
                max: j.job_max_salary,
                currency: j.job_salary_currency || 'USD',
                period:
                  (j.job_salary_period?.toLowerCase() as 'yearly' | 'monthly' | 'hourly') ||
                  'yearly',
              }
            : undefined,
        jobUrl: j.job_google_link || j.job_apply_link || '',
        applyUrl: j.job_apply_link,
        source: 'jsearch',
        postedAt: j.job_posted_at_datetime_utc,
        expiresAt: j.job_offer_expiration_datetime_utc,
        employmentType: j.job_employment_type,
      };
    });

    return { jobs, total: jobs.length };
  } catch (err) {
    log.error('JSearch error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// ADZUNA API
// ============================================================================

async function searchAdzuna(
  req: SearchRequest,
  appId: string,
  appKey: string
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  try {
    // Adzuna uses country-specific endpoints; default to US
    const country = 'us';
    const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/${req.page}`);
    url.searchParams.set('app_id', appId);
    url.searchParams.set('app_key', appKey);
    // Request max results (50) for comprehensive coverage
    url.searchParams.set('results_per_page', '50');
    url.searchParams.set('what', req.query);

    if (req.location) {
      url.searchParams.set('where', req.location);
    }

    if (req.datePosted && req.datePosted !== 'all') {
      const daysMap: Record<string, number> = {
        today: 1,
        '3days': 3,
        week: 7,
        month: 30,
      };
      url.searchParams.set('max_days_old', String(daysMap[req.datePosted]));
    }

    const res = await fetch(url.toString());

    if (!res.ok) {
      log.warn('Adzuna API error', { status: res.status });
      return { jobs: [], total: 0, error: `Adzuna API returned ${res.status}` };
    }

    const data = (await res.json()) as {
      count?: number;
      results?: Array<{
        id: string;
        title: string;
        company?: { display_name?: string };
        location?: { display_name?: string };
        description?: string;
        salary_min?: number;
        salary_max?: number;
        redirect_url?: string;
        created?: string;
        contract_type?: string;
      }>;
    };

    if (!data.results) {
      return { jobs: [], total: 0 };
    }

    const jobs: JobResult[] = data.results.map((j) => ({
      id: `adzuna_${j.id}`,
      title: j.title,
      company: j.company?.display_name || 'Unknown Company',
      location: j.location?.display_name,
      description: j.description,
      descriptionSnippet: j.description?.slice(0, 300),
      salary:
        j.salary_min || j.salary_max
          ? {
              min: j.salary_min,
              max: j.salary_max,
              currency: 'USD',
              period: 'yearly',
            }
          : undefined,
      jobUrl: j.redirect_url || '',
      source: 'adzuna',
      postedAt: j.created,
      employmentType: j.contract_type,
    }));

    return { jobs, total: data.count || jobs.length };
  } catch (err) {
    log.error('Adzuna error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// REMOTEOK API (FREE, no auth required)
// ============================================================================

async function searchRemoteOK(
  req: SearchRequest
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  // RemoteOK only returns remote jobs, skip if not relevant
  if (!req.remoteOnly && req.location && !req.location.toLowerCase().includes('remote')) {
    return { jobs: [], total: 0 };
  }

  try {
    const url = new URL('https://remoteok.com/api');
    // RemoteOK doesn't have search params, we filter client-side

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'TACo-JobSearch/1.0',
      },
    });

    if (!res.ok) {
      log.warn('RemoteOK API error', { status: res.status });
      return { jobs: [], total: 0, error: `RemoteOK API returned ${res.status}` };
    }

    const data = (await res.json()) as Array<{
      id?: string;
      slug?: string;
      position?: string;
      company?: string;
      company_logo?: string;
      location?: string;
      description?: string;
      salary_min?: number;
      salary_max?: number;
      url?: string;
      date?: string;
      tags?: string[];
    }>;

    // First element is often legal notice, skip it
    const jobs = data
      .slice(1)
      .filter((j) => {
        if (!j.position) return false;
        // Client-side filter by query
        const searchText = `${j.position} ${j.company} ${j.tags?.join(' ')}`.toLowerCase();
        const queryTerms = req.query.toLowerCase().split(/\s+/);
        return queryTerms.some((term) => searchText.includes(term));
      })
      .slice(0, req.pageSize)
      .map(
        (j): JobResult => ({
          id: `remoteok_${j.id || j.slug}`,
          title: j.position || 'Unknown Position',
          company: j.company || 'Unknown Company',
          companyLogo: j.company_logo,
          location: j.location || 'Remote',
          locationType: 'remote',
          description: j.description,
          descriptionSnippet: j.description?.replace(/<[^>]+>/g, ' ').slice(0, 300),
          salary:
            j.salary_min || j.salary_max
              ? {
                  min: j.salary_min,
                  max: j.salary_max,
                  currency: 'USD',
                  period: 'yearly',
                }
              : undefined,
          jobUrl: j.url || `https://remoteok.com/l/${j.slug}`,
          source: 'remoteok',
          postedAt: j.date,
        })
      );

    return { jobs, total: jobs.length };
  } catch (err) {
    log.error('RemoteOK error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// SERPAPI (Google Jobs)
// ============================================================================

async function searchSerpAPI(
  req: SearchRequest,
  apiKey: string
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  try {
    const url = new URL('https://serpapi.com/search.json');
    url.searchParams.set('engine', 'google_jobs');
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('q', req.query);

    if (req.location) {
      url.searchParams.set('location', req.location);
    }

    // Date filter
    if (req.datePosted && req.datePosted !== 'all') {
      const chipMap: Record<string, string> = {
        today: 'date_posted:today',
        '3days': 'date_posted:3days',
        week: 'date_posted:week',
        month: 'date_posted:month',
      };
      url.searchParams.set('chips', chipMap[req.datePosted]);
    }

    const res = await fetch(url.toString());

    if (!res.ok) {
      log.warn('SerpAPI error', { status: res.status });
      return { jobs: [], total: 0, error: `SerpAPI returned ${res.status}` };
    }

    const data = (await res.json()) as {
      jobs_results?: Array<{
        job_id?: string;
        title?: string;
        company_name?: string;
        location?: string;
        description?: string;
        detected_extensions?: {
          posted_at?: string;
          schedule_type?: string;
          salary?: string;
          work_from_home?: boolean;
        };
        job_highlights?: Array<{ title?: string; items?: string[] }>;
        apply_options?: Array<{ link?: string; title?: string }>;
        share_link?: string;
      }>;
    };

    if (!data.jobs_results) {
      return { jobs: [], total: 0 };
    }

    const jobs: JobResult[] = data.jobs_results.slice(0, req.pageSize).map((j) => {
      // Parse salary from string like "$80,000 - $120,000 a year"
      let salary: JobResult['salary'] | undefined;
      if (j.detected_extensions?.salary) {
        const salaryMatch = j.detected_extensions.salary.match(/\$?([\d,]+)\s*[-–]\s*\$?([\d,]+)/);
        if (salaryMatch) {
          salary = {
            min: parseInt(salaryMatch[1].replace(/,/g, ''), 10),
            max: parseInt(salaryMatch[2].replace(/,/g, ''), 10),
            currency: 'USD',
            period: j.detected_extensions.salary.includes('hour') ? 'hourly' : 'yearly',
          };
        }
      }

      return {
        id: `serpapi_${j.job_id || Math.random().toString(36).slice(2)}`,
        title: j.title || 'Unknown Position',
        company: j.company_name || 'Unknown Company',
        location: j.location,
        locationType: j.detected_extensions?.work_from_home ? 'remote' : 'onsite',
        description: j.description,
        descriptionSnippet: j.description?.slice(0, 300),
        salary,
        jobUrl: j.share_link || j.apply_options?.[0]?.link || '',
        applyUrl: j.apply_options?.[0]?.link,
        source: 'serpapi',
        postedAt: j.detected_extensions?.posted_at,
        employmentType: j.detected_extensions?.schedule_type,
      };
    });

    return { jobs, total: jobs.length };
  } catch (err) {
    log.error('SerpAPI error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// GREENHOUSE API (Free Public ATS Endpoint)
// ============================================================================

// Popular companies using Greenhouse - we search these when no specific company is given
// Organized by category for easy maintenance
const GREENHOUSE_BOARDS = [
  // AI/ML & Data (30)
  'openai',
  'anthropic',
  'scale',
  'databricks',
  'c3',
  'snorkel',
  'huggingface',
  'runwayml',
  'midjourney',
  'character',
  'anyscale',
  'langchain',
  'weaviate',
  'pinecone',
  'chroma',
  'mosaicml',
  'arize',
  'fiddler',
  'truera',
  'whylabs',
  'monte-carlo',
  'bigeye',
  'metaplane',
  'getdbt',
  'hex',
  'observable',
  'preset',
  'astronomer',
  'fivetran',
  'airbyte',
  'dbt',

  // Fintech (30)
  'stripe',
  'plaid',
  'coinbase',
  'robinhood',
  'chime',
  'brex',
  'mercury',
  'ramp',
  'gusto',
  'checkr',
  'billcom',
  'square',
  'affirm',
  'klarna',
  'wise',
  'revolut',
  'upgrade',
  'sofi',
  'marqeta',
  'modern-treasury',
  'synapse',
  'carta',
  'pulley',
  'angel-list',
  'fundbox',
  'bluevine',
  'novo',
  'relay',
  'nium',
  'airwallex',
  'rapyd',
  'nuvei',

  // SaaS/Enterprise (35)
  'airtable',
  'notion',
  'figma',
  'miro',
  'asana',
  'monday',
  'smartsheet',
  'workato',
  'retool',
  'outreach',
  'salesloft',
  'gong',
  'chorus',
  'zoominfo',
  'intercom',
  'zendesk',
  'freshworks',
  'appian',
  'uipath',
  'coda',
  'confluence',
  'trello',
  'basecamp',
  'wrike',
  'clickup',
  'craft',
  'jira',
  'bitbucket',
  'github',
  'codepen',
  'replit',
  'stackblitz',
  'codesandbox',
  'datadog',
  'new-relic',
  'dynatrace',
  'pagerduty',

  // Developer Tools & Infrastructure (35)
  'hashicorp',
  'twilio',
  'sendgrid',
  'auth0',
  '1password',
  'cloudflare',
  'fastly',
  'lacework',
  'snyk',
  'launchdarkly',
  'gitlab',
  'sourcegraph',
  'linear',
  'raycast',
  'docker',
  'kubernetes',
  'terraform',
  'ansible',
  'puppet',
  'chef',
  'circleci',
  'travis-ci',
  'jenkins',
  'github-enterprise',
  'sentry',
  'bugsnag',
  'rollbar',
  'honeybadger',
  'elastic',
  'logzio',

  // Communication & Collaboration (20)
  'discord',
  'slack',
  'zoom',
  'calendly',
  'loom',
  'pitch',
  'descript',
  'webflow',
  'framer',
  'spline',
  'mural',
  'conceptboard',
  'lucidchart',
  'drawio',
  'diagrams',
  'excalidraw',
  'tldraw',
  'figjam',
  'sketch',

  // Consumer Tech & Apps (25)
  'airbnb',
  'instacart',
  'doordash',
  'thumbtack',
  'taskrabbit',
  'nextdoor',
  'offerup',
  'letgo',
  'poshmark',
  'mercari',
  'thredup',
  'warbyparker',
  'allbirds',
  'glossier',
  'peloton',
  'strava',
  'duolingo',
  'headspace',
  'calm',
  'myfitnesspal',
  'fitbit',
  'whoop',
  'oura',
  'eight-sleep',
  'levels',

  // Healthcare & Bio (20)
  'tempus',
  'color',
  '23andme',
  'helix',
  'invitae',
  'adaptimmune',
  'stemcentrx',
  'flatiron',
  'lyra',
  'ginger',
  'ro',
  'hims',
  'hims-hers',
  'pillpack',
  'capsule',
  'alto',
  'truepill',
  'cureatr',
  'empiric-health',
  'viz-ai',

  // Marketplaces & Real Estate (15)
  'upwork',
  'fiverr',
  'etsy',
  'realtor',
  'zillow',
  'opendoor',
  'redfin',
  'compass',
  'kellerwilliams',
  'trulia',
  'homesnap',
  'apartment-list',
  'rent-the-runway',
  'turo',

  // E-commerce & DTC Brands (15)
  'away',
  'quip',
  'everlane',
  'reformation',
  'outdoorvoices',
  'gymshark',
  'stitchfix',
  'brooklinen',
  'casper',
  'purple',
  'leesa',
  'nectar-sleep',

  // Gaming & Entertainment (15)
  'unity',
  'unreal',
  'epic-games',
  'roblox',
  'twitch',
  'youtube',
  'spotify',
  'soundcloud',
  'bandcamp',
  'pandora',
  'iheartmedia',
  'sonos',
  'rokid',
  'magic-leap',

  // EdTech (10)
  'coursera',
  'udemy',
  'udacity',
  'khan-academy',
  'masterclass',
  'skillshare',
  'codecademy',
  'pluralsight',
  'linkedin-learning',
];

// Number of ATS companies to search in parallel (balance coverage vs latency)
const ATS_SEARCH_LIMIT = 10;

async function searchGreenhouse(
  req: SearchRequest,
  companies?: string[]
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  const boardsToSearch = companies || GREENHOUSE_BOARDS.slice(0, ATS_SEARCH_LIMIT);
  const allJobs: JobResult[] = [];

  try {
    const promises = boardsToSearch.map(async (board) => {
      try {
        const url = `https://boards-api.greenhouse.io/v1/boards/${board}/jobs`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'TACo-JobSearch/1.0' },
        });

        if (!res.ok) return [];

        const data = (await res.json()) as {
          jobs?: Array<{
            id: number;
            title: string;
            location?: { name?: string };
            absolute_url?: string;
            updated_at?: string;
            metadata?: Array<{ name?: string; value?: string }>;
          }>;
        };

        if (!data.jobs) return [];

        // Filter by query
        const queryLower = req.query.toLowerCase();
        return data.jobs
          .filter((j) => {
            const titleMatch = j.title.toLowerCase().includes(queryLower);
            const locationMatch =
              !req.location ||
              j.location?.name?.toLowerCase().includes(req.location.toLowerCase()) ||
              (req.remoteOnly && j.location?.name?.toLowerCase().includes('remote'));
            return titleMatch && locationMatch;
          })
          .map(
            (j): JobResult => ({
              id: `greenhouse_${board}_${j.id}`,
              title: j.title,
              company: board.charAt(0).toUpperCase() + board.slice(1),
              location: j.location?.name,
              locationType: j.location?.name?.toLowerCase().includes('remote')
                ? 'remote'
                : 'onsite',
              jobUrl: j.absolute_url || `https://boards.greenhouse.io/${board}/jobs/${j.id}`,
              applyUrl: j.absolute_url,
              source: 'greenhouse',
              postedAt: j.updated_at,
            })
          );
      } catch {
        return [];
      }
    });

    const results = await Promise.all(promises);
    results.forEach((jobs) => allJobs.push(...jobs));

    return { jobs: allJobs.slice(0, req.pageSize), total: allJobs.length };
  } catch (err) {
    log.error('Greenhouse error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// LEVER API (Free Public ATS Endpoint)
// ============================================================================

// Popular companies using Lever - comprehensive list
const LEVER_BOARDS = [
  // Big Tech / Platform (15)
  'netflix',
  'spotify',
  'cloudflare',
  'reddit',
  'pinterest',
  'snap',
  'tiktok',
  'discord',
  'twitch',
  'shopify',
  'squarespace',
  'wix',
  'godaddy',
  'autodesk',
  'adobe',

  // Developer Tools & Infrastructure (25)
  'postman',
  'vercel',
  'supabase',
  'prisma',
  'planetscale',
  'railway',
  'render',
  'fly',
  'deno',
  'tailscale',
  'sentry',
  'mux',
  'ngrok',
  'twilio',
  'heroku',
  'gitlab',
  'github',
  'atlassian',
  'auth0',
  'okta',
  'datadog',
  'elastic',
  'pingcap',
  'kong',
  'hasura',

  // Productivity & No-code (15)
  'zapier',
  'webflow',
  'linear',
  'retool',
  'coda',
  'loom',
  'notion',
  'figma',
  'miro',
  'pitch',
  'descript',
  'canva',
  'kajabi',
  'teachable',
  'thinkific',

  // Fintech (20)
  'plaid',
  'modern-treasury',
  'column',
  'lithic',
  'stripe',
  'brex',
  'mercury',
  'ramp',
  'gusto',
  'checkr',
  'square',
  'affirm',
  'wise',
  'revolut',
  'marqeta',
  'synapse',
  'carta',
  'pulley',
  'angel-list',
  'fundbox',

  // AI/ML & Data (15)
  'weights-and-biases',
  'labelbox',
  'roboflow',
  'arize',
  'fiddler',
  'truera',
  'whylabs',
  'monte-carlo',
  'bigeye',
  'metaplane',
  'fivetran',
  'airbyte',
  'dbt',
  'hex',
  'observable',

  // Enterprise & SaaS (15)
  'ashby',
  'rippling',
  'vanta',
  'gong',
  'chorus',
  'outreach',
  'salesloft',
  'zoominfo',
  'intercom',
  'zendesk',
  'freshworks',
  'appian',
  'uipath',
  'workato',
  'retool',

  // Consumer & Marketplaces (10)
  'airbnb',
  'instacart',
  'doordash',
  'thumbtack',
  'taskrabbit',
  'nextdoor',
  'poshmark',
  'etsy',
  'depop',
  'stockx',
];

async function searchLever(
  req: SearchRequest,
  companies?: string[]
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  const boardsToSearch = companies || LEVER_BOARDS.slice(0, ATS_SEARCH_LIMIT);
  const allJobs: JobResult[] = [];

  try {
    const promises = boardsToSearch.map(async (board) => {
      try {
        const url = `https://api.lever.co/v0/postings/${board}?mode=json`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'TACo-JobSearch/1.0' },
        });

        if (!res.ok) return [];

        const data = (await res.json()) as Array<{
          id: string;
          text: string;
          categories?: {
            commitment?: string;
            location?: string;
            team?: string;
            department?: string;
          };
          hostedUrl?: string;
          applyUrl?: string;
          createdAt?: number;
          description?: string;
          descriptionPlain?: string;
          additional?: string;
          additionalPlain?: string;
          workplaceType?: string;
        }>;

        if (!Array.isArray(data)) return [];

        // Filter by query
        const queryLower = req.query.toLowerCase();
        return data
          .filter((j) => {
            const titleMatch = j.text.toLowerCase().includes(queryLower);
            const locationMatch =
              !req.location ||
              j.categories?.location?.toLowerCase().includes(req.location.toLowerCase()) ||
              (req.remoteOnly && j.workplaceType === 'remote');
            return titleMatch && locationMatch;
          })
          .map(
            (j): JobResult => ({
              id: `lever_${board}_${j.id}`,
              title: j.text,
              company: board.charAt(0).toUpperCase() + board.slice(1),
              location: j.categories?.location,
              locationType: j.workplaceType === 'remote' ? 'remote' : 'onsite',
              description: j.descriptionPlain,
              descriptionSnippet: j.descriptionPlain?.slice(0, 300),
              jobUrl: j.hostedUrl || `https://jobs.lever.co/${board}/${j.id}`,
              applyUrl: j.applyUrl,
              source: 'lever',
              postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
              employmentType: j.categories?.commitment,
            })
          );
      } catch {
        return [];
      }
    });

    const results = await Promise.all(promises);
    results.forEach((jobs) => allJobs.push(...jobs));

    return { jobs: allJobs.slice(0, req.pageSize), total: allJobs.length };
  } catch (err) {
    log.error('Lever error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// ASHBY API (Free Public ATS Endpoint)
// ============================================================================

// Popular companies using Ashby - comprehensive list
const ASHBY_BOARDS = [
  // Fintech
  'ramp',
  'mercury',
  'carta',
  'brex',
  'pipe',
  'jeeves',
  // HR Tech
  'deel',
  'lattice',
  'gusto',
  'rippling',
  'oyster',
  'remote',
  // Analytics / Data
  'amplitude',
  'dbt-labs',
  'airbyte',
  'materialize',
  'hex',
  'census',
  // Productivity
  'loom',
  'notion',
  'linear',
  'pitch',
  // Design
  'figma',
  'framer',
  // AI/ML
  'anthropic',
  'cohere',
  'jasper',
  'copy-ai',
  // Developer Tools
  'gitpod',
  'sourcegraph',
  'snyk',
];

async function searchAshby(
  req: SearchRequest,
  companies?: string[]
): Promise<{ jobs: JobResult[]; total: number; error?: string }> {
  const boardsToSearch = companies || ASHBY_BOARDS.slice(0, ATS_SEARCH_LIMIT);
  const allJobs: JobResult[] = [];

  try {
    const promises = boardsToSearch.map(async (board) => {
      try {
        // Ashby uses a GraphQL-like API
        const url = `https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobBoardWithTeams`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'TACo-JobSearch/1.0',
          },
          body: JSON.stringify({
            operationName: 'ApiJobBoardWithTeams',
            variables: {
              organizationHostedJobsPageName: board,
            },
            query: `
              query ApiJobBoardWithTeams($organizationHostedJobsPageName: String!) {
                jobBoard: jobBoardWithTeams(
                  organizationHostedJobsPageName: $organizationHostedJobsPageName
                ) {
                  teams {
                    id
                    name
                    jobs {
                      id
                      title
                      locationName
                      isRemote
                      employmentType
                      publishedDate
                    }
                  }
                }
              }
            `,
          }),
        });

        if (!res.ok) return [];

        const data = (await res.json()) as {
          data?: {
            jobBoard?: {
              teams?: Array<{
                name?: string;
                jobs?: Array<{
                  id: string;
                  title: string;
                  locationName?: string;
                  isRemote?: boolean;
                  employmentType?: string;
                  publishedDate?: string;
                }>;
              }>;
            };
          };
        };

        const teams = data?.data?.jobBoard?.teams || [];
        const jobs: JobResult[] = [];

        // Filter by query
        const queryLower = req.query.toLowerCase();

        for (const team of teams) {
          for (const job of team.jobs || []) {
            const titleMatch = job.title.toLowerCase().includes(queryLower);
            const locationMatch =
              !req.location ||
              job.locationName?.toLowerCase().includes(req.location.toLowerCase()) ||
              (req.remoteOnly && job.isRemote);

            if (titleMatch && locationMatch) {
              jobs.push({
                id: `ashby_${board}_${job.id}`,
                title: job.title,
                company: board.charAt(0).toUpperCase() + board.slice(1),
                location: job.locationName,
                locationType: job.isRemote ? 'remote' : 'onsite',
                jobUrl: `https://jobs.ashbyhq.com/${board}/${job.id}`,
                applyUrl: `https://jobs.ashbyhq.com/${board}/${job.id}/application`,
                source: 'ashby',
                postedAt: job.publishedDate,
                employmentType: job.employmentType,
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

    return { jobs: allJobs.slice(0, req.pageSize), total: allJobs.length };
  } catch (err) {
    log.error('Ashby error', err);
    return { jobs: [], total: 0, error: String(err) };
  }
}

// ============================================================================
// SERPAPI CACHING (uses KV or in-memory fallback)
// ============================================================================

// In-memory cache for environments without KV
const serpMemoryCache = new Map<string, { jobs: JobResult[]; expiresAt: number }>();
const SERP_CACHE_TTL_MS = 36 * 60 * 60 * 1000; // 36 hours

function generateSerpCacheKey(req: SearchRequest): string {
  const parts = [
    'serp',
    req.query.toLowerCase().replace(/\s+/g, '_'),
    req.location?.toLowerCase().replace(/\s+/g, '_') || 'any',
    req.remoteOnly ? 'remote' : 'all',
    req.datePosted || 'all',
  ];
  return parts.join(':');
}

async function getCachedSerpResults(env: Env, cacheKey: string): Promise<JobResult[] | null> {
  // Try KV first (if bound)
  if ('SEARCH_CACHE' in env && env.SEARCH_CACHE) {
    try {
      const cached = await (env.SEARCH_CACHE as KVNamespace).get(cacheKey, 'json');
      if (cached) return cached as JobResult[];
    } catch (err) {
      log.warn('KV cache read failed', err);
    }
  }

  // Fall back to memory cache
  const memCached = serpMemoryCache.get(cacheKey);
  if (memCached && memCached.expiresAt > Date.now()) {
    return memCached.jobs;
  }

  return null;
}

async function cacheSerpResults(env: Env, cacheKey: string, jobs: JobResult[]): Promise<void> {
  // Try KV first (if bound)
  if ('SEARCH_CACHE' in env && env.SEARCH_CACHE) {
    try {
      await (env.SEARCH_CACHE as KVNamespace).put(cacheKey, JSON.stringify(jobs), {
        expirationTtl: 129600, // 36 hours in seconds
      });
      log.info('Cached SerpAPI results to KV', { cacheKey, count: jobs.length });
      return;
    } catch (err) {
      log.warn('KV cache write failed', err);
    }
  }

  // Fall back to memory cache
  serpMemoryCache.set(cacheKey, {
    jobs,
    expiresAt: Date.now() + SERP_CACHE_TTL_MS,
  });

  // Clean up old entries (keep cache size reasonable)
  if (serpMemoryCache.size > 100) {
    const now = Date.now();
    for (const [key, value] of serpMemoryCache.entries()) {
      if (value.expiresAt < now) {
        serpMemoryCache.delete(key);
      }
    }
  }
}

// ============================================================================
// MAIN HANDLER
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
    return jsonError('Invalid JSON in request body', 400);
  }

  const validation = SearchRequestSchema.safeParse(body);
  if (!validation.success) {
    return jsonError('Invalid request', 400, validation.error.errors);
  }

  const req = validation.data;
  log.info('Job search', { query: req.query, location: req.location, page: req.page });

  // Run primary searches in parallel
  const sources: { name: string; count: number; error?: string }[] = [];
  const allJobs: JobResult[] = [];

  const searchPromises: Promise<void>[] = [];

  // ============================================================================
  // SERPAPI PRIMARY SOURCE (with 36-hour cache)
  // ============================================================================

  // Check cache FIRST before any API calls
  const cacheKey = generateSerpCacheKey(req);
  let serpJobs: JobResult[] = [];
  let serpError: string | undefined;
  let serpFromCache = false;

  if (env.SERPAPI_KEY) {
    // Try cache first
    const cached = await getCachedSerpResults(env, cacheKey);
    if (cached && cached.length > 0) {
      log.info('Using cached SerpAPI results', { cacheKey, count: cached.length });
      serpJobs = cached;
      serpFromCache = true;
    } else {
      // Cache miss - call SerpAPI
      log.info('SerpAPI cache miss, fetching fresh', { cacheKey, query: req.query });
      const serpResult = await searchSerpAPI(req, env.SERPAPI_KEY);
      serpJobs = serpResult.jobs;
      serpError = serpResult.error;

      // Cache results for 36 hours
      if (serpJobs.length > 0) {
        await cacheSerpResults(env, cacheKey, serpJobs);
      }
    }

    sources.push({
      name: 'serpapi',
      count: serpJobs.length,
      error: serpFromCache ? 'cached (36h)' : serpError,
    });
    allJobs.push(...serpJobs);
  } else {
    sources.push({ name: 'serpapi', count: 0, error: 'Not configured' });
  }

  // ============================================================================
  // JSEARCH (RapidAPI aggregator - LinkedIn, Indeed, etc.)
  // ============================================================================
  if (env.JSEARCH_API_KEY) {
    searchPromises.push(
      searchJSearch(req, env.JSEARCH_API_KEY).then((result) => {
        sources.push({ name: 'jsearch', count: result.jobs.length, error: result.error });
        allJobs.push(...result.jobs);
      })
    );
  } else {
    sources.push({ name: 'jsearch', count: 0, error: 'Not configured' });
  }

  // ============================================================================
  // ADZUNA (3 pages concurrent for ~150 results)
  // ============================================================================
  if (env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY) {
    const adzunaPages = [1, 2, 3];
    const adzunaResults: JobResult[] = [];
    let adzunaError: string | undefined;

    searchPromises.push(
      Promise.all(
        adzunaPages.map((page) =>
          searchAdzuna({ ...req, page }, env.ADZUNA_APP_ID!, env.ADZUNA_APP_KEY!).then((result) => {
            adzunaResults.push(...result.jobs);
            if (result.error) adzunaError = result.error;
          })
        )
      ).then(() => {
        sources.push({ name: 'adzuna', count: adzunaResults.length, error: adzunaError });
        allJobs.push(...adzunaResults);
      })
    );
  } else {
    sources.push({ name: 'adzuna', count: 0, error: 'Not configured' });
  }

  // ============================================================================
  // ATS DIRECT APIs (always active - free and reliable)
  // ============================================================================

  // RemoteOK (free, remote-only jobs)
  if (req.remoteOnly || !req.location || req.location.toLowerCase().includes('remote')) {
    searchPromises.push(
      searchRemoteOK(req).then((result) => {
        sources.push({ name: 'remoteok', count: result.jobs.length, error: result.error });
        allJobs.push(...result.jobs);
      })
    );
  }

  // Greenhouse, Lever, Ashby (free public APIs)
  searchPromises.push(
    searchGreenhouse(req).then((result) => {
      sources.push({ name: 'greenhouse', count: result.jobs.length, error: result.error });
      allJobs.push(...result.jobs);
    })
  );

  searchPromises.push(
    searchLever(req).then((result) => {
      sources.push({ name: 'lever', count: result.jobs.length, error: result.error });
      allJobs.push(...result.jobs);
    })
  );

  searchPromises.push(
    searchAshby(req).then((result) => {
      sources.push({ name: 'ashby', count: result.jobs.length, error: result.error });
      allJobs.push(...result.jobs);
    })
  );

  // Wait for all ATS sources
  await Promise.allSettled(searchPromises);

  // Deduplicate by title + company
  const seen = new Set<string>();
  const deduped: JobResult[] = [];
  for (const job of allJobs) {
    const key = `${job.title.toLowerCase()}_${job.company.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(job);
    }
  }

  // Sort by posted date (most recent first), then by source priority
  deduped.sort((a, b) => {
    if (a.postedAt && b.postedAt) {
      return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
    }
    if (a.postedAt) return -1;
    if (b.postedAt) return 1;
    return 0;
  });

  // Paginate
  const start = 0; // Already paginated at source level
  const jobs = deduped.slice(start, start + req.pageSize);

  const response: SearchResponse = {
    success: true,
    query: req.query,
    location: req.location,
    page: req.page,
    pageSize: req.pageSize,
    totalResults: deduped.length,
    jobs,
    sources,
  };

  // Log detailed source info including errors
  const sourceDetails = sources
    .map((s) => {
      if (s.error) {
        return `${s.name}:${s.count}(ERROR:${s.error})`;
      }
      return `${s.name}:${s.count}`;
    })
    .join(', ');

  // Log errors separately for visibility
  const failedSources = sources.filter((s) => s.error && s.count === 0);
  if (failedSources.length > 0) {
    log.warn('Some search sources failed', {
      query: req.query,
      failed: failedSources.map((s) => ({ name: s.name, error: s.error })),
    });
  }

  log.info('Search complete', {
    query: req.query,
    totalResults: deduped.length,
    sources: sourceDetails,
  });

  return new Response(JSON.stringify(response), {
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

// ============================================================================
// UTILITIES
// ============================================================================

function jsonError(message: string, status: number, details?: unknown): Response {
  return new Response(
    JSON.stringify({ success: false, error: message, ...(details ? { details } : {}) }),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    }
  );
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
