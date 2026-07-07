/**
 * Job Search API Health Check
 *
 * Tests connectivity to all job search sources and reports status.
 * Used for diagnostics and monitoring.
 *
 * GET /api/apply/health
 *
 * Returns:
 * {
 *   status: 'healthy' | 'degraded' | 'unhealthy',
 *   timestamp: string,
 *   sources: {
 *     jsearch: { status: 'ok' | 'error', latency: number, error?: string },
 *     adzuna: { status: 'ok' | 'error', latency: number, error?: string },
 *     remoteok: { status: 'ok' | 'error', latency: number, error?: string },
 *     greenhouse: { status: 'ok' | 'error', latency: number, error?: string },
 *     lever: { status: 'ok' | 'error', latency: number, error?: string },
 *     ashby: { status: 'ok' | 'error', latency: number, error?: string },
 *   }
 * }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Health');

interface Env {
  JSEARCH_API_KEY?: string;
  ADZUNA_APP_ID?: string;
  ADZUNA_APP_KEY?: string;
}

interface SourceHealth {
  status: 'ok' | 'error' | 'not_configured';
  latency: number;
  error?: string;
  results?: number;
}

interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  sources: {
    jsearch: SourceHealth;
    adzuna: SourceHealth;
    remoteok: SourceHealth;
    greenhouse: SourceHealth;
    lever: SourceHealth;
    ashby: SourceHealth;
  };
}

async function testJSearch(apiKey: string): Promise<SourceHealth> {
  const start = Date.now();
  try {
    const url =
      'https://jsearch.p.rapidapi.com/search?query=software%20engineer&page=1&num_pages=1';
    const res = await fetch(url, {
      headers: {
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      },
    });

    const latency = Date.now() - start;

    if (!res.ok) {
      const text = await res.text();
      return {
        status: 'error',
        latency,
        error: `HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }

    const data = (await res.json()) as { data?: unknown[] };
    const results = data.data?.length || 0;

    return { status: 'ok', latency, results };
  } catch (err) {
    return { status: 'error', latency: Date.now() - start, error: String(err) };
  }
}

async function testAdzuna(appId: string, appKey: string): Promise<SourceHealth> {
  const start = Date.now();
  try {
    const url = `https://api.adzuna.com/v1/api/jobs/us/search/1?app_id=${appId}&app_key=${appKey}&results_per_page=5&what=software`;
    const res = await fetch(url);

    const latency = Date.now() - start;

    if (!res.ok) {
      const text = await res.text();
      return {
        status: 'error',
        latency,
        error: `HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }

    const data = (await res.json()) as { results?: unknown[] };
    const results = data.results?.length || 0;

    return { status: 'ok', latency, results };
  } catch (err) {
    return { status: 'error', latency: Date.now() - start, error: String(err) };
  }
}

async function testRemoteOK(): Promise<SourceHealth> {
  const start = Date.now();
  try {
    const res = await fetch('https://remoteok.com/api', {
      headers: { 'User-Agent': 'TACo-JobSearch/1.0' },
    });

    const latency = Date.now() - start;

    if (!res.ok) {
      return { status: 'error', latency, error: `HTTP ${res.status}` };
    }

    const data = await res.json();
    const results = Array.isArray(data) ? data.length : 0;

    return { status: 'ok', latency, results };
  } catch (err) {
    return { status: 'error', latency: Date.now() - start, error: String(err) };
  }
}

async function testGreenhouse(): Promise<SourceHealth> {
  const start = Date.now();
  try {
    // Test with Stripe's board
    const res = await fetch('https://boards-api.greenhouse.io/v1/boards/stripe/jobs', {
      headers: { 'User-Agent': 'TACo-JobSearch/1.0' },
    });

    const latency = Date.now() - start;

    if (!res.ok) {
      return { status: 'error', latency, error: `HTTP ${res.status}` };
    }

    const data = (await res.json()) as { jobs?: unknown[] };
    const results = data.jobs?.length || 0;

    return { status: 'ok', latency, results };
  } catch (err) {
    return { status: 'error', latency: Date.now() - start, error: String(err) };
  }
}

async function testLever(): Promise<SourceHealth> {
  const start = Date.now();
  try {
    // Test with Netflix's board
    const res = await fetch('https://api.lever.co/v0/postings/netflix?mode=json', {
      headers: { 'User-Agent': 'TACo-JobSearch/1.0' },
    });

    const latency = Date.now() - start;

    if (!res.ok) {
      return { status: 'error', latency, error: `HTTP ${res.status}` };
    }

    const data = (await res.json()) as unknown[];
    const results = Array.isArray(data) ? data.length : 0;

    return { status: 'ok', latency, results };
  } catch (err) {
    return { status: 'error', latency: Date.now() - start, error: String(err) };
  }
}

async function testAshby(): Promise<SourceHealth> {
  const start = Date.now();
  try {
    // Test Ashby's GraphQL endpoint
    const query = {
      operationName: 'ApiJobBoardWithTeams',
      variables: { organizationHostedJobsPageName: 'ramp' },
      query: `query ApiJobBoardWithTeams($organizationHostedJobsPageName: String!) {
        jobBoard: jobBoardWithTeams(organizationHostedJobsPageName: $organizationHostedJobsPageName) {
          teams { name jobs { id title } }
        }
      }`,
    };

    const res = await fetch('https://jobs.ashbyhq.com/api/non-user-graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'TACo-JobSearch/1.0',
      },
      body: JSON.stringify(query),
    });

    const latency = Date.now() - start;

    if (!res.ok) {
      return { status: 'error', latency, error: `HTTP ${res.status}` };
    }

    const data = (await res.json()) as {
      data?: { jobBoard?: { teams?: Array<{ jobs?: unknown[] }> } };
    };
    let results = 0;
    if (data.data?.jobBoard?.teams) {
      for (const team of data.data.jobBoard.teams) {
        results += team.jobs?.length || 0;
      }
    }

    return { status: 'ok', latency, results };
  } catch (err) {
    return { status: 'error', latency: Date.now() - start, error: String(err) };
  }
}

export async function onRequestGet(context: { request: Request; env: Env }) {
  const { env } = context;

  log.info('Health check started');

  // Test all sources in parallel
  const [jsearch, adzuna, remoteok, greenhouse, lever, ashby] = await Promise.all([
    env.JSEARCH_API_KEY
      ? testJSearch(env.JSEARCH_API_KEY)
      : Promise.resolve({ status: 'not_configured' as const, latency: 0 }),
    env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY
      ? testAdzuna(env.ADZUNA_APP_ID, env.ADZUNA_APP_KEY)
      : Promise.resolve({ status: 'not_configured' as const, latency: 0 }),
    testRemoteOK(),
    testGreenhouse(),
    testLever(),
    testAshby(),
  ]);

  const sources = { jsearch, adzuna, remoteok, greenhouse, lever, ashby };

  // Determine overall status
  const configured = Object.values(sources).filter((s) => s.status !== 'not_configured');
  const working = configured.filter((s) => s.status === 'ok');

  let status: HealthResponse['status'];
  if (working.length === configured.length) {
    status = 'healthy';
  } else if (working.length >= configured.length / 2) {
    status = 'degraded';
  } else {
    status = 'unhealthy';
  }

  const response: HealthResponse = {
    status,
    timestamp: new Date().toISOString(),
    sources,
  };

  log.info('Health check complete', {
    status,
    sources: Object.entries(sources)
      .map(([name, s]) => `${name}:${s.status}`)
      .join(', '),
  });

  return new Response(JSON.stringify(response), {
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
