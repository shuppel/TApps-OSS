/**
 * Job Scrape Proxy API
 *
 * POST /api/jobs/scrape
 *
 * Scrapes a job posting URL and extracts structured data using heuristics.
 * No authentication required. Rate limited to 10 requests per IP per minute.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { resumeLog } from '../../lib/logger';

interface Env {
  // No environment variables required
}

// =============================================================================
// TYPES & INTERFACES
// =============================================================================

interface JobScrapeResponse {
  success: boolean;
  source?: string; // 'greenhouse' | 'lever' | 'json-ld' | 'generic'
  title?: string;
  company?: string;
  location?: string;
  description?: string;
  salaryRange?: string;
  employmentType?: string;
  url: string;
  extractionMethod: string;
  error?: string;
  fallbackReason?: string;
}

interface ExtractedData {
  title?: string;
  company?: string;
  location?: string;
  description?: string;
  salaryRange?: string;
  employmentType?: string;
}

interface RateLimitState {
  count: number;
  resetAt: number;
}

// =============================================================================
// RATE LIMITING (per IP, 10 req/min)
// =============================================================================

const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute

const rateLimitStore: Map<string, RateLimitState> = new Map();

function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();

  let state = rateLimitStore.get(ip);

  // Reset if we're past the reset time
  if (!state || now >= state.resetAt) {
    state = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
    rateLimitStore.set(ip, state);
  }

  const remaining = RATE_LIMIT_MAX - state.count;

  if (remaining <= 0) {
    return { allowed: false, remaining: 0, resetAt: state.resetAt };
  }

  return { allowed: true, remaining, resetAt: state.resetAt };
}

function incrementRateLimit(ip: string): void {
  const state = rateLimitStore.get(ip);
  if (state) {
    state.count++;
    rateLimitStore.set(ip, state);
  }
}

// =============================================================================
// CORS HEADERS
// =============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// =============================================================================
// REQUEST VALIDATION
// =============================================================================

const ScrapeRequestSchema = z.object({
  url: z.string().url('Must be a valid URL'),
});

// =============================================================================
// BLOCKLIST / PROTECTED SITES
// =============================================================================

const BOT_PROTECTED_SITES = ['linkedin.com', 'indeed.com', 'glassdoor.com'];

function isBotProtected(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return BOT_PROTECTED_SITES.some((site) => lower === site || lower.endsWith(`.${site}`));
}

// =============================================================================
// URL VALIDATION
// =============================================================================

function validateUrl(urlStr: string): { valid: boolean; url?: URL; error?: string } {
  let url: URL;
  try {
    url = new URL(urlStr);
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }

  if (url.protocol !== 'https:') {
    return { valid: false, error: 'URL must use HTTPS' };
  }

  if (!url.hostname || url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return { valid: false, error: 'Invalid hostname' };
  }

  // Reject IP addresses
  if (/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) {
    return { valid: false, error: 'IP addresses are not allowed' };
  }

  return { valid: true, url };
}

// =============================================================================
// FETCH WITH TIMEOUT
// =============================================================================

async function fetchWithTimeout(
  url: string,
  timeoutMs: number
): Promise<{ success: boolean; text?: string; status?: number; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        error: `Fetch failed: HTTP ${response.status}`,
      };
    }

    const text = await response.text();
    return { success: true, text };
  } catch (err) {
    clearTimeout(timeoutId);
    const message = err instanceof Error ? err.message : 'Unknown error';
    if (err instanceof Error && err.name === 'AbortError') {
      return { success: false, error: 'Fetch failed: timeout after 5s' };
    }
    return { success: false, error: `Fetch failed: ${message}` };
  }
}

// =============================================================================
// EXTRACTION METHODS
// =============================================================================

function extractJsonLd(html: string): ExtractedData | null {
  const jsonLdPattern =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = jsonLdPattern.exec(html)) !== null) {
    try {
      const jsonContent = match[1].trim();
      const parsed = JSON.parse(jsonContent);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      for (const item of items) {
        if (item['@type'] === 'JobPosting') {
          const result = extractJobPostingData(item);
          if (result.title || result.description) {
            return result;
          }
        }

        // Check @graph array
        if (item['@graph'] && Array.isArray(item['@graph'])) {
          for (const graphItem of item['@graph']) {
            if (graphItem['@type'] === 'JobPosting') {
              const result = extractJobPostingData(graphItem);
              if (result.title || result.description) {
                return result;
              }
            }
          }
        }
      }
    } catch {
      // Continue to next script tag if parsing fails
      continue;
    }
  }

  return null;
}

function extractJobPostingData(item: Record<string, unknown>): ExtractedData {
  const result: ExtractedData = {};

  if (item.title) result.title = cleanHtml(String(item.title));
  if (item.description) result.description = cleanHtml(String(item.description));

  const org = item.hiringOrganization as Record<string, unknown> | undefined;
  if (org?.name) result.company = cleanHtml(String(org.name));

  const loc = item.jobLocation as Record<string, unknown> | undefined;
  const addr = loc?.address as Record<string, unknown> | undefined;
  if (addr?.addressLocality) {
    result.location = cleanHtml(String(addr.addressLocality));
    if (addr.addressRegion) {
      result.location += `, ${cleanHtml(String(addr.addressRegion))}`;
    }
  } else if (addr?.addressCountry) {
    result.location = cleanHtml(String(addr.addressCountry));
  }

  if (item.employmentType) {
    result.employmentType = Array.isArray(item.employmentType)
      ? item.employmentType.join(', ')
      : String(item.employmentType);
  }

  const bs = item.baseSalary as Record<string, unknown> | undefined;
  if (bs) {
    const currency = String(bs.currency || '');
    const val = bs.value as Record<string, unknown> | undefined;
    const min = val?.minValue ?? val?.value;
    const max = val?.maxValue ?? val?.value;
    const unit = String(val?.unitText || '');
    if (min !== undefined && max !== undefined) {
      result.salaryRange = `${currency}${min} - ${currency}${max}${unit ? `/${unit}` : ''}`;
    }
  }

  return result;
}

function extractWithRegex(html: string, pattern: RegExp): string | undefined {
  const match = html.match(pattern);
  return match ? cleanHtml(match[1]) : undefined;
}

function extractGreenhouse(html: string, hostname: string): ExtractedData | null {
  const result: ExtractedData = {};

  // Description heuristics
  result.description =
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*app-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    ) ||
    extractWithRegex(
      html,
      /<div[^>]*id=["']job-app-body["'][^>]*>([\s\S]*?)<\/div>/i
    ) ||
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*job-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    ) ||
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*content[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    );

  // Title heuristics
  result.title =
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*app-title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    ) ||
    extractWithRegex(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i);

  // Company heuristics
  result.company = extractWithRegex(
    html,
    /<div[^>]*class=["'][^"']*company-name[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
  );

  if (!result.company) {
    const subdomainMatch = hostname.match(/^([^.]+)\.greenhouse\.io$/i);
    if (subdomainMatch) {
      result.company = subdomainMatch[1]
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
  }

  if (result.title || result.description) {
    return result;
  }

  return null;
}

function extractLever(html: string): ExtractedData | null {
  const result: ExtractedData = {};

  // Description heuristics
  result.description =
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*posting-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    ) ||
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*job-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    ) ||
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*content[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    );

  // Title heuristics
  result.title =
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*posting-headline[^"']*["'][^>]*>[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/i
    ) ||
    extractWithRegex(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    extractWithRegex(
      html,
      /<div[^>]*class=["'][^"']*posting-title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    );

  if (result.title || result.description) {
    return result;
  }

  return null;
}

function extractGeneric(html: string): ExtractedData | null {
  // Remove script/style/noscript for cleaner analysis
  let clean = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, '');

  // Find divs that contain job-related keywords
  const divPattern = /<div[^>]*>([\s\S]*?)<\/div>/gi;
  let bestDiv: string | null = null;
  let bestScore = 0;

  let match;
  while ((match = divPattern.exec(clean)) !== null) {
    const inner = match[1].toLowerCase();
    const score =
      (inner.includes('experience') ? 2 : 0) +
      (inner.includes('requirements') ? 2 : 0) +
      (inner.includes('qualifications') ? 2 : 0) +
      (inner.includes('responsibilities') ? 2 : 0) +
      (inner.includes('description') ? 1 : 0) +
      (inner.includes('apply') ? 1 : 0) +
      (inner.includes('benefits') ? 1 : 0);

    const textLen = match[0].length;
    // Prefer larger blocks with keywords, but not the entire body
    if (score >= 3 && textLen > bestScore && textLen < 50000) {
      bestScore = textLen;
      bestDiv = match[0];
    }
  }

  if (bestDiv) {
    return { description: cleanHtml(bestDiv) };
  }

  return null;
}

// =============================================================================
// HTML CLEANING
// =============================================================================

function cleanHtml(html: string): string {
  let text = html;

  // === STEP 1: Remove unwanted blocks entirely ===
  // script, style, noscript, iframe — these contain raw JS/CSS that must not leak
  const unwantedBlocks = ['script', 'style', 'noscript', 'iframe', 'svg', 'canvas', 'template'];
  for (const tag of unwantedBlocks) {
    // Match from <tag...> to </tag> using non-greedy but with a line-length limit
    // to avoid catastrophic backtracking on massive inline styles
    const re = new RegExp(`<${tag}\\b[\\s\\S]{0,5000}?</${tag}>`, 'gi');
    text = text.replace(re, ' ');
  }

  // === STEP 2: Convert structural CLOSING tags to newlines BEFORE stripping ===
  // This preserves paragraph/section breaks from the HTML structure
  text = text.replace(/<\/p\s*>/gi, '\n\n');
  text = text.replace(/<\/div\s*>/gi, '\n');
  text = text.replace(/<\/section\s*>/gi, '\n');
  text = text.replace(/<\/article\s*>/gi, '\n');
  text = text.replace(/<\/main\s*>/gi, '\n');
  text = text.replace(/<\/details\s*>/gi, '\n');
  text = text.replace(/<\/summary\s*>/gi, '\n');
  text = text.replace(/<\/h[1-6]\s*>/gi, '\n\n');
  text = text.replace(/<\/tr\s*>/gi, '\n');
  text = text.replace(/<\/(td|th)\s*>/gi, ' ');
  text = text.replace(/<\/blockquote\s*>/gi, '\n\n');

  // === STEP 3: Convert <br> to newlines ===
  text = text.replace(/<br\s*\/?>/gi, '\n');

  // === STEP 4: Convert list items to bullet text ===
  // Opening <li> → bullet marker. The content after it is preserved.
  text = text.replace(/<li\b[^>]*>/gi, '\n  • ');
  // Remove closing </li> — the bullet and content are already captured
  text = text.replace(/<\/li\s*>/gi, '');
  // Remove list container tags entirely — they add no semantic value in plain text
  text = text.replace(/<(ul|ol)\b[^>]*>/gi, '\n');
  text = text.replace(/<\/(ul|ol)\s*>/gi, '\n');

  // === STEP 5: Strip ALL remaining tags ===
  // Repeated passes handle tags that are revealed after stripping outer tags
  for (let pass = 0; pass < 5; pass++) {
    const before = text;
    // Match <...> where ... does not contain >
    // This is the ultimate safety net — catches div, span, a, p, img, etc.
    text = text.replace(/<[^>]*>/g, ' ');
    if (text === before) break;
  }

  // === STEP 6: Decode entities ===
  text = decodeHtmlEntities(text);

  // === STEP 7: Normalize whitespace ===
  // Collapse horizontal whitespace (spaces, tabs, non-breaking spaces)
  text = text.replace(/[ \t\u00A0]+/g, ' ');
  // Collapse 3+ newlines to double newline
  text = text.replace(/\n{3,}/g, '\n\n');
  // Trim each line, filter empty, rejoin
  text = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');

  return text.trim();
}

function decodeHtmlEntities(text: string): string {
  const entities: Record<string, string> = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&#x27;': "'",
    '&#x2F;': '/',
    '&apos;': "'",
    '&mdash;': '—',
    '&ndash;': '–',
    '&bull;': '•',
    '&hellip;': '...',
    '&lsquo;': '\u2018',
    '&rsquo;': '\u2019',
    '&ldquo;': '\u201C',
    '&rdquo;': '\u201D',
    '&#8217;': "'",
    '&#8220;': '\u201C',
    '&#8221;': '\u201D',
    '&#8211;': '–',
    '&#8212;': '—',
    '&raquo;': '»',
    '&laquo;': '«',
    '&trade;': '™',
    '&copy;': '©',
    '&reg;': '®',
    '&euro;': '€',
    '&pound;': '£',
    '&yen;': '¥',
    '&cent;': '¢',
    '&minus;': '-',
    '&times;': '×',
    '&divide;': '÷',
    '&infin;': '∞',
    '&plusmn;': '±',
    '&frasl;': '/',
    '&percnt;': '%',
    '&num;': '#',
    '&commat;': '@',
  };

  let result = text;
  for (const [entity, replacement] of Object.entries(entities)) {
    result = result.split(entity).join(replacement);
  }

  // Numeric entities
  result = result.replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
  result = result.replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );

  return result;
}

// =============================================================================
// MAIN HANDLER
// =============================================================================

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request } = context;

  // Rate limiting
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(clientIp);
  if (!rateLimit.allowed) {
    resumeLog.warn('Rate limit exceeded', { ip: clientIp });
    return new Response(
      JSON.stringify({
        success: false,
        url: '',
        extractionMethod: 'rate_limited',
        error: 'Rate limit exceeded: maximum 10 requests per minute',
        fallbackReason: 'rate_limited',
      } as JobScrapeResponse),
      {
        status: 429,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(Math.ceil(rateLimit.resetAt / 1000)),
        },
      }
    );
  }

  // Parse body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({
        success: false,
        url: '',
        extractionMethod: 'validation_error',
        error: 'Invalid JSON body',
        fallbackReason: 'validation_error',
      } as JobScrapeResponse),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const validation = ScrapeRequestSchema.safeParse(body);
  if (!validation.success) {
    return new Response(
      JSON.stringify({
        success: false,
        url: '',
        extractionMethod: 'validation_error',
        error: validation.error.errors.map((e) => e.message).join(', '),
        fallbackReason: 'validation_error',
      } as JobScrapeResponse),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const { url: urlStr } = validation.data;

  // Validate URL
  const urlValidation = validateUrl(urlStr);
  if (!urlValidation.valid || !urlValidation.url) {
    resumeLog.warn('Invalid URL', { url: urlStr, reason: urlValidation.error });
    return new Response(
      JSON.stringify({
        success: false,
        url: urlStr,
        extractionMethod: 'validation_error',
        error: urlValidation.error || 'Invalid URL',
        fallbackReason: 'validation_error',
      } as JobScrapeResponse),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const url = urlValidation.url;

  // Check bot-protected sites
  if (isBotProtected(url.hostname)) {
    resumeLog.info('Blocked bot-protected site', { url: urlStr, hostname: url.hostname });
    return new Response(
      JSON.stringify({
        success: false,
        url: urlStr,
        extractionMethod: 'blocked',
        error: 'This site is known to block automated access',
        fallbackReason: 'bot_protected_site',
      } as JobScrapeResponse),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  // Fetch
  const fetchResult = await fetchWithTimeout(urlStr, 5000);
  if (!fetchResult.success || !fetchResult.text) {
    resumeLog.warn('Fetch failed', { url: urlStr, error: fetchResult.error });
    return new Response(
      JSON.stringify({
        success: false,
        url: urlStr,
        extractionMethod: 'fetch_failed',
        error: fetchResult.error || 'Fetch failed',
        fallbackReason: 'network_error',
      } as JobScrapeResponse),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const html = fetchResult.text;

  // Try extraction methods in order
  let extracted: ExtractedData | null = null;
  let source = '';
  let extractionMethod = '';

  // a. JSON-LD
  extracted = extractJsonLd(html);
  if (extracted) {
    source = 'json-ld';
    extractionMethod = 'json-ld';
    resumeLog.info('Extracted via JSON-LD', { url: urlStr });
  }

  // b. Greenhouse
  if (!extracted && /greenhouse\.io/i.test(url.hostname)) {
    extracted = extractGreenhouse(html, url.hostname);
    if (extracted) {
      source = 'greenhouse';
      extractionMethod = 'greenhouse_heuristic';
      resumeLog.info('Extracted via Greenhouse heuristic', { url: urlStr });
    }
  }

  // c. Lever
  if (!extracted && (/lever\.co/i.test(url.hostname) || /jobs\.lever\.co/i.test(url.hostname))) {
    extracted = extractLever(html);
    if (extracted) {
      source = 'lever';
      extractionMethod = 'lever_heuristic';
      resumeLog.info('Extracted via Lever heuristic', { url: urlStr });
    }
  }

  // d. Generic
  if (!extracted) {
    extracted = extractGeneric(html);
    if (extracted) {
      source = 'generic';
      extractionMethod = 'generic_heuristic';
      resumeLog.info('Extracted via generic heuristic', { url: urlStr });
    }
  }

  // Increment rate limit after successful processing
  incrementRateLimit(clientIp);

  if (!extracted || (!extracted.title && !extracted.description)) {
    resumeLog.warn('Extraction failed', { url: urlStr });
    return new Response(
      JSON.stringify({
        success: false,
        url: urlStr,
        extractionMethod: 'extraction_failed',
        error: 'Could not extract job description',
        fallbackReason: 'extraction_failed',
      } as JobScrapeResponse),
      {
        status: 422,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  // Build response
  const response: JobScrapeResponse = {
    success: true,
    url: urlStr,
    source,
    extractionMethod,
    title: extracted.title,
    company: extracted.company,
    location: extracted.location,
    description: extracted.description,
    salaryRange: extracted.salaryRange,
    employmentType: extracted.employmentType,
  };

  resumeLog.info('Job scraped successfully', {
    url: urlStr,
    source,
    hasTitle: !!extracted.title,
    hasDescription: !!extracted.description,
  });

  return new Response(JSON.stringify(response), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
