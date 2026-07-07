/**
 * Portal Scanner Service - 3-Level Job Discovery
 *
 * Client-side API caller for portal scanning endpoint.
 * Implements three discovery levels:
 * - Level 1: Playwright direct scraping (custom career pages)
 * - Level 2: ATS API integration (Greenhouse, Lever public APIs)
 * - Level 3: WebSearch broad discovery (fallback)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  ScanTarget,
  ScanSession,
  ScanHistory,
  DiscoveredJob,
  ScanSource,
  PortalType,
} from '../../../../schemas/tenure';
import { generateId } from '../../../../schemas/tenure';
import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'

const log = logger.create('Apply:Scanner');

// ============================================================================
// TYPES
// ============================================================================

export interface ScanConfig {
  targetId: string;
  portalUrl?: string;
  companyName: string;
  portalType?: PortalType;
  sources: ScanSource[];
  dedupeAgainstHistory: boolean;
  maxResults?: number;
  includeRemoteOnly?: boolean;
  keywords?: string[]; // For WebSearch targeting
}

export interface ScanResult {
  session: ScanSession;
  jobs: DiscoveredJob[];
}

export interface PortalDetectionResult {
  portalType: PortalType;
  confidence: number;
  apiAvailable: boolean;
  apiEndpoint?: string;
}

export interface ScanError {
  error: string;
  code: string;
  details?: unknown;
}

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class PortalScannerError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'PortalScannerError';
  }
}

// ============================================================================
// PORTAL SCANNER SERVICE
// ============================================================================

export class PortalScannerService {
  private readonly apiEndpoint: string;
  private readonly apiKey?: string;

  constructor(apiEndpoint: string = '/api/apply/scan', apiKey?: string) {
    this.apiEndpoint = apiEndpoint;
    this.apiKey = apiKey;
  }

  /**
   * Execute a portal scan with 3-level discovery
   */
  async scan(config: ScanConfig): Promise<ScanResult> {
    try {
      const headers = this.buildHeaders();

      const scanSession: ScanSession = {
        id: generateId(),
        targetId: config.targetId,
        status: 'scanning',
        sources: config.sources,
        startedAt: new Date(),
        totalDiscovered: 0,
        newJobs: 0,
        duplicatesSkipped: 0,
        errors: [],
        dedupeAgainstHistory: config.dedupeAgainstHistory,
      };

      log.info('Starting portal scan', {
        sessionId: scanSession.id,
        targetId: config.targetId,
        sources: config.sources,
      });

      // Make API call
      const response = await authFetch(this.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sessionId: scanSession.id,
          ...config,
        }),
      });

      if (!response.ok) {
        const errorData: ScanError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new PortalScannerError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      const data: ScanResult = await response.json();

      log.info('Portal scan completed', {
        sessionId: data.session.id,
        totalDiscovered: data.session.totalDiscovered,
        newJobs: data.session.newJobs,
        duplicatesSkipped: data.session.duplicatesSkipped,
      });

      return data;
    } catch (error) {
      if (error instanceof PortalScannerError) {
        throw error;
      }

      throw new PortalScannerError(
        error instanceof Error ? error.message : 'Failed to scan portal',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * Scan via Playwright direct (Level 1)
   * Works for custom career pages
   */
  async scanPlaywrightDirect(config: ScanConfig): Promise<DiscoveredJob[]> {
    return this.scanWithSource(config, 'playwright_direct');
  }

  /**
   * Scan via Greenhouse/Lever API (Level 2)
   * Uses public job board APIs for more reliable, structured data
   */
  async scanATSApi(config: ScanConfig): Promise<DiscoveredJob[]> {
    return this.scanWithSource(config, 'greenhouse_api');
  }

  /**
   * Scan via WebSearch (Level 3)
   * Broad discovery fallback using search engine APIs
   */
  async scanWebSearch(config: ScanConfig): Promise<DiscoveredJob[]> {
    return this.scanWithSource(config, 'websearch_broad');
  }

  /**
   * Scan with a specific source
   */
  private async scanWithSource(config: ScanConfig, source: ScanSource): Promise<DiscoveredJob[]> {
    try {
      const headers = this.buildHeaders();

      const response = await authFetch(`${this.apiEndpoint}/source/${source}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        const errorData: ScanError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new PortalScannerError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      const data: { jobs: DiscoveredJob[] } = await response.json();

      log.info('Source scan completed', {
        source,
        jobsFound: data.jobs.length,
      });

      return data.jobs;
    } catch (error) {
      if (error instanceof PortalScannerError) {
        throw error;
      }

      throw new PortalScannerError(
        error instanceof Error ? error.message : `Failed to scan with source: ${source}`,
        'SCAN_SOURCE_ERROR',
        0,
        { source }
      );
    }
  }

  /**
   * Deduplicate jobs against scan history
   * Returns new jobs and count of duplicates
   */
  deduplicateJobs(
    jobs: DiscoveredJob[],
    history: ScanHistory
  ): { newJobs: DiscoveredJob[]; duplicates: number } {
    const newJobs: DiscoveredJob[] = [];
    let duplicates = 0;

    for (const job of jobs) {
      if (history.scannedJobKeys.has(job.dedupeKey)) {
        duplicates++;
        log.debug('Duplicate job skipped', {
          jobId: job.id,
          title: job.title,
          company: job.company,
        });
      } else {
        newJobs.push(job);
      }
    }

    log.info('Deduplication completed', {
      total: jobs.length,
      new: newJobs.length,
      duplicates,
    });

    return { newJobs, duplicates };
  }

  /**
   * Detect portal type from URL
   * Uses pattern matching and optional API check
   */
  async detectPortalType(url: string): Promise<PortalDetectionResult> {
    try {
      const headers = this.buildHeaders();

      const response = await authFetch(`${this.apiEndpoint}/detect`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        // Fallback to client-side detection
        return this.detectPortalTypeClientSide(url);
      }

      const data: PortalDetectionResult = await response.json();

      log.info('Portal type detected', {
        url,
        portalType: data.portalType,
        confidence: data.confidence,
      });

      return data;
    } catch (error) {
      log.warn('Portal detection API failed, using client-side fallback', { error });
      return this.detectPortalTypeClientSide(url);
    }
  }

  /**
   * Client-side portal type detection (fallback)
   */
  private detectPortalTypeClientSide(url: string): PortalDetectionResult {
    const urlLower = url.toLowerCase();

    // Greenhouse
    if (urlLower.includes('greenhouse.io') || urlLower.includes('boards.greenhouse.io')) {
      return {
        portalType: 'greenhouse',
        confidence: 1.0,
        apiAvailable: true,
        apiEndpoint: this.extractGreenhouseApiEndpoint(url),
      };
    }

    // Lever
    if (urlLower.includes('lever.co') || urlLower.includes('jobs.lever.co')) {
      return {
        portalType: 'lever',
        confidence: 1.0,
        apiAvailable: true,
        apiEndpoint: this.extractLeverApiEndpoint(url),
      };
    }

    // Workday
    if (urlLower.includes('myworkdayjobs.com') || urlLower.includes('workday')) {
      return {
        portalType: 'workday',
        confidence: 0.9,
        apiAvailable: false,
      };
    }

    // Ashby
    if (urlLower.includes('ashbyhq.com') || urlLower.includes('jobs.ashbyhq.com')) {
      return {
        portalType: 'ashby',
        confidence: 0.9,
        apiAvailable: true,
      };
    }

    // Unknown/Custom
    return {
      portalType: 'custom',
      confidence: 0.5,
      apiAvailable: false,
    };
  }

  /**
   * Extract Greenhouse API endpoint from job board URL
   */
  private extractGreenhouseApiEndpoint(url: string): string | undefined {
    // Example: https://boards.greenhouse.io/company
    // API: https://boards-api.greenhouse.io/v1/boards/company/jobs
    const match = url.match(/boards\.greenhouse\.io\/([^/?]+)/);
    if (match && match[1]) {
      return `https://boards-api.greenhouse.io/v1/boards/${match[1]}/jobs`;
    }
    return undefined;
  }

  /**
   * Extract Lever API endpoint from job board URL
   */
  private extractLeverApiEndpoint(url: string): string | undefined {
    // Example: https://jobs.lever.co/company
    // API: https://api.lever.co/v0/postings/company
    const match = url.match(/jobs\.lever\.co\/([^/?]+)/);
    if (match && match[1]) {
      return `https://api.lever.co/v0/postings/${match[1]}`;
    }
    return undefined;
  }

  /**
   * Validate scan config
   */
  validateConfig(config: ScanConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!config.targetId) {
      errors.push('Target ID is required');
    }

    if (!config.companyName) {
      errors.push('Company name is required');
    }

    if (!config.sources || config.sources.length === 0) {
      errors.push('At least one scan source is required');
    }

    // If using playwright_direct, portalUrl is required
    if (config.sources.includes('playwright_direct') && !config.portalUrl) {
      errors.push('Portal URL is required for Playwright direct scanning');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey;
    }

    return headers;
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const portalScannerService = new PortalScannerService();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Prepare scan config from scan target
 */
export function prepareScanConfig(
  target: ScanTarget,
  options?: {
    sources?: ScanSource[];
    dedupeAgainstHistory?: boolean;
    maxResults?: number;
    keywords?: string[];
  }
): ScanConfig {
  // Determine sources based on portal type
  let sources: ScanSource[] = options?.sources || [];

  if (sources.length === 0) {
    switch (target.portalType) {
      case 'greenhouse':
      case 'lever':
      case 'ashby':
        sources = ['greenhouse_api', 'websearch_broad'];
        break;
      case 'workday':
        sources = ['playwright_direct', 'websearch_broad'];
        break;
      case 'custom':
      case 'unknown':
        sources = ['playwright_direct', 'websearch_broad'];
        break;
    }
  }

  return {
    targetId: target.id,
    portalUrl: target.portalUrl,
    companyName: target.companyName,
    portalType: target.portalType,
    sources,
    dedupeAgainstHistory: options?.dedupeAgainstHistory ?? true,
    maxResults: options?.maxResults,
    keywords: options?.keywords,
  };
}

/**
 * Estimate scan time based on sources
 */
export function estimateScanTime(sources: ScanSource[]): number {
  let estimatedSeconds = 0;

  for (const source of sources) {
    switch (source) {
      case 'playwright_direct':
        estimatedSeconds += 30; // 30 seconds for scraping
        break;
      case 'greenhouse_api':
        estimatedSeconds += 5; // 5 seconds for API call
        break;
      case 'websearch_broad':
        estimatedSeconds += 15; // 15 seconds for search
        break;
    }
  }

  return estimatedSeconds;
}

/**
 * Get recommended scan sources for portal type
 */
export function getRecommendedSources(portalType: PortalType): ScanSource[] {
  switch (portalType) {
    case 'greenhouse':
    case 'lever':
    case 'ashby':
      return ['greenhouse_api', 'websearch_broad'];
    case 'workday':
      return ['playwright_direct', 'websearch_broad'];
    case 'custom':
    case 'unknown':
      return ['playwright_direct', 'websearch_broad'];
    default:
      return ['websearch_broad'];
  }
}
