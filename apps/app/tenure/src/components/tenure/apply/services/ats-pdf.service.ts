/**
 * ATS PDF Service - ATS-Optimized Resume PDF Generation
 *
 * Client-side API caller for ATS PDF generation endpoint.
 * Features:
 * - Keyword injection for ATS compatibility
 * - Template-based rendering
 * - Adaptive framing per archetype (6 archetypes)
 * - ATS compatibility analysis
 *
 * Archetypes:
 * - ai_platform: Production systems, observability, evals
 * - agentic_workflows: Orchestration, HITL, reliability
 * - technical_pm: Discovery, PRDs, metrics
 * - solutions_architect: System design, enterprise integrations
 * - fde: Fast delivery, client-facing
 * - transformation_lead: Change management, adoption
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { ResumeArchetype, ArchetypeProfile } from '../../../../schemas/tenure';
import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'
import { downloadATSPDF, previewATSPDF, type ResumeContent } from '../utils/pdf-renderer';

const log = logger.create('Apply:ATS');

// ============================================================================
// TYPES
// ============================================================================

export interface ResumeData {
  summary?: string;
  experiences: {
    company: string;
    title: string;
    dates: string;
    bullets: string[];
  }[];
  education: {
    institution: string;
    degree: string;
    field?: string;
    graduationDate?: string;
  }[];
  skills: string[];
  certifications?: string[];
  projects?: {
    name: string;
    description: string;
    technologies: string[];
  }[];
  languages?: string[];
}

export interface ATSPDFConfig {
  resumeData: ResumeData;
  archetype?: ResumeArchetype;
  targetKeywords: string[];

  // Template options
  template: 'classic' | 'modern' | 'minimal' | 'executive';
  fontSize?: number;
  margins?: { top: number; bottom: number; left: number; right: number };
  pageSize?: 'letter' | 'a4';

  // ATS optimization
  includeInvisibleKeywords?: boolean; // Hidden ATS keywords (white text)
  optimizeForATS?: boolean; // Simple formatting for ATS
  keywordDensity?: 'low' | 'medium' | 'high'; // How aggressively to inject keywords
}

export interface ATSPDFResult {
  pdfBlob: Blob;
  pdfUrl: string;

  // ATS analysis
  atsScore: number; // 0-100
  keywordsIncluded: string[];
  keywordsMissing: string[];
  formatWarnings: string[];

  // Metadata
  generatedAt: Date;
  archetype?: ResumeArchetype;
  template: string;
}

export interface ATSAnalysis {
  score: number;
  keywordsFound: string[];
  keywordsMissing: string[];
  warnings: string[];
  suggestions: string[];
}

export interface ATSPDFError {
  error: string;
  code: string;
  details?: unknown;
}

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class ATSPDFServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ATSPDFServiceError';
  }
}

// ============================================================================
// ATS PDF SERVICE
// ============================================================================

export class ATSPDFService {
  private readonly apiEndpoint: string;
  private readonly apiKey?: string;

  constructor(apiEndpoint: string = '/api/apply/ats-pdf', apiKey?: string) {
    this.apiEndpoint = apiEndpoint;
    this.apiKey = apiKey;
  }

  /**
   * Generate ATS-optimized PDF
   */
  async generatePDF(config: ATSPDFConfig): Promise<ATSPDFResult> {
    try {
      const headers = this.buildHeaders();

      log.info('Generating ATS PDF', {
        archetype: config.archetype,
        template: config.template,
        keywordCount: config.targetKeywords.length,
      });

      const response = await authFetch(this.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        const errorData: ATSPDFError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new ATSPDFServiceError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      // Response is multipart: JSON metadata + PDF blob
      const contentType = response.headers.get('Content-Type');

      if (contentType?.includes('application/json')) {
        // JSON response with PDF URL
        const data = await response.json();

        log.info('ATS PDF generated', {
          atsScore: data.atsScore,
          keywordsIncluded: data.keywordsIncluded.length,
          warnings: data.formatWarnings.length,
        });

        return {
          ...data,
          generatedAt: new Date(),
        };
      } else {
        // Direct PDF blob response
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        log.info('ATS PDF blob generated');

        return {
          pdfBlob: blob,
          pdfUrl: url,
          atsScore: 0, // Will be calculated separately
          keywordsIncluded: [],
          keywordsMissing: [],
          formatWarnings: [],
          generatedAt: new Date(),
          archetype: config.archetype,
          template: config.template,
        };
      }
    } catch (error) {
      if (error instanceof ATSPDFServiceError) {
        throw error;
      }

      throw new ATSPDFServiceError(
        error instanceof Error ? error.message : 'Failed to generate ATS PDF',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * Analyze ATS compatibility of existing PDF
   */
  async analyzeATS(pdfFile: File, targetKeywords: string[]): Promise<ATSAnalysis> {
    try {
      const headers = this.buildHeadersWithoutContentType();

      const formData = new FormData();
      formData.append('pdf', pdfFile);
      formData.append('targetKeywords', JSON.stringify(targetKeywords));

      const response = await fetch(`${this.apiEndpoint}/analyze`, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errorData: ATSPDFError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new ATSPDFServiceError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      const analysis: ATSAnalysis = await response.json();

      log.info('ATS analysis completed', {
        score: analysis.score,
        keywordsFound: analysis.keywordsFound.length,
        warnings: analysis.warnings.length,
      });

      return analysis;
    } catch (error) {
      if (error instanceof ATSPDFServiceError) {
        throw error;
      }

      throw new ATSPDFServiceError(
        error instanceof Error ? error.message : 'Failed to analyze ATS compatibility',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * Get archetype profile
   */
  async getArchetypeProfile(archetype: ResumeArchetype): Promise<ArchetypeProfile> {
    try {
      const headers = this.buildHeaders();

      const response = await fetch(`${this.apiEndpoint}/archetypes/${archetype}`, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        throw new ATSPDFServiceError(
          'Failed to fetch archetype profile',
          'ARCHETYPE_NOT_FOUND',
          response.status
        );
      }

      const profile: ArchetypeProfile = await response.json();

      log.info('Archetype profile fetched', { archetype });

      return profile;
    } catch (error) {
      if (error instanceof ATSPDFServiceError) {
        throw error;
      }

      throw new ATSPDFServiceError(
        error instanceof Error ? error.message : 'Failed to fetch archetype profile',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * List all available archetypes
   */
  async listArchetypes(): Promise<ArchetypeProfile[]> {
    try {
      const headers = this.buildHeaders();

      const response = await fetch(`${this.apiEndpoint}/archetypes`, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        throw new ATSPDFServiceError('Failed to fetch archetypes', 'FETCH_FAILED', response.status);
      }

      const archetypes: ArchetypeProfile[] = await response.json();

      log.info('Archetypes fetched', { count: archetypes.length });

      return archetypes;
    } catch (error) {
      if (error instanceof ATSPDFServiceError) {
        throw error;
      }

      throw new ATSPDFServiceError(
        error instanceof Error ? error.message : 'Failed to fetch archetypes',
        'NETWORK_ERROR',
        0
      );
    }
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

  private buildHeadersWithoutContentType(): Record<string, string> {
    const headers: Record<string, string> = {};

    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey;
    }

    return headers;
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const atsPDFService = new ATSPDFService();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Prepare ATS PDF config from resume data
 */
export function prepareATSPDFConfig(
  resumeData: ResumeData,
  options: {
    archetype?: ResumeArchetype;
    targetKeywords: string[];
    template?: 'classic' | 'modern' | 'minimal' | 'executive';
    optimizeForATS?: boolean;
  }
): ATSPDFConfig {
  return {
    resumeData,
    archetype: options.archetype,
    targetKeywords: options.targetKeywords,
    template: options.template || 'modern',
    optimizeForATS: options.optimizeForATS ?? true,
    includeInvisibleKeywords: false, // Conservative default
    keywordDensity: 'medium',
    pageSize: 'letter',
  };
}

/**
 * Calculate ATS score from analysis
 */
export function calculateATSScore(
  keywordsIncluded: string[],
  keywordsMissing: string[],
  formatWarnings: string[]
): number {
  const totalKeywords = keywordsIncluded.length + keywordsMissing.length;

  if (totalKeywords === 0) {
    return 50; // Neutral score if no keywords specified
  }

  // Base score from keyword coverage
  const keywordScore = (keywordsIncluded.length / totalKeywords) * 100;

  // Penalize for format warnings
  const warningPenalty = Math.min(formatWarnings.length * 5, 30);

  const finalScore = Math.max(0, Math.min(100, keywordScore - warningPenalty));

  return Math.round(finalScore);
}

/**
 * Get recommended archetype based on job description keywords
 */
export function recommendArchetype(keywords: string[]): ResumeArchetype {
  const keywordsLower = keywords.map((k) => k.toLowerCase());

  // AI Platform indicators
  const aiPlatformKeywords = [
    'llm',
    'model',
    'inference',
    'observability',
    'evaluation',
    'embedding',
    'rag',
    'training',
  ];
  if (keywordsLower.some((k) => aiPlatformKeywords.some((ai) => k.includes(ai)))) {
    return 'ai_platform';
  }

  // Agentic Workflows indicators
  const agenticKeywords = [
    'agent',
    'orchestration',
    'workflow',
    'automation',
    'hitl',
    'reliability',
    'multi-agent',
  ];
  if (keywordsLower.some((k) => agenticKeywords.some((ag) => k.includes(ag)))) {
    return 'agentic_workflows';
  }

  // Technical PM indicators
  const pmKeywords = ['roadmap', 'prd', 'stakeholder', 'discovery', 'metrics', 'okr', 'product'];
  if (keywordsLower.some((k) => pmKeywords.some((pm) => k.includes(pm)))) {
    return 'technical_pm';
  }

  // Solutions Architect indicators
  const saKeywords = [
    'architecture',
    'system design',
    'enterprise',
    'integration',
    'scalability',
    'microservices',
  ];
  if (keywordsLower.some((k) => saKeywords.some((sa) => k.includes(sa)))) {
    return 'solutions_architect';
  }

  // Transformation Lead indicators
  const tlKeywords = [
    'transformation',
    'change management',
    'adoption',
    'enablement',
    'leadership',
  ];
  if (keywordsLower.some((k) => tlKeywords.some((tl) => k.includes(tl)))) {
    return 'transformation_lead';
  }

  // FDE (Fast Delivery Engineer) as default
  return 'fde';
}

/**
 * Extract keywords from job description
 */
export function extractKeywordsFromJD(jobDescription: string): string[] {
  // Simple keyword extraction (in production, use NLP service)
  const commonWords = new Set([
    'the',
    'a',
    'an',
    'and',
    'or',
    'but',
    'in',
    'on',
    'at',
    'to',
    'for',
    'of',
    'with',
    'by',
    'from',
    'as',
    'is',
    'was',
    'are',
    'were',
    'be',
    'been',
    'have',
    'has',
    'had',
    'do',
    'does',
    'did',
    'will',
    'would',
    'should',
    'could',
    'may',
    'might',
    'must',
    'can',
    'this',
    'that',
    'these',
    'those',
  ]);

  const words = jobDescription
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !commonWords.has(word));

  // Count frequency
  const freq = new Map<string, number>();
  for (const word of words) {
    freq.set(word, (freq.get(word) || 0) + 1);
  }

  // Return top keywords by frequency
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map((entry) => entry[0]);
}

// ============================================================================
// HIGH-LEVEL: GENERATE + DOWNLOAD IN ONE CALL
// ============================================================================

export interface GeneratePDFRequest {
  jobTitle: string;
  company: string;
  jobDescriptionText: string;
  masterResume: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    linkedIn?: string;
    summary?: string;
    experiences: {
      id: string;
      company: string;
      title: string;
      dates: string;
      bullets: string[];
      skills?: string[];
    }[];
    education: { institution: string; degree: string; field?: string; graduationDate?: string }[];
    skills: string[];
    certifications?: string[];
  };
  archetype?: ResumeArchetype;
  download?: boolean; // true = download, false = return preview URL
}

/**
 * Full flow: call backend to AI-reframe content, then render + download PDF.
 * Returns the preview URL (revoke when done) or null if download=true.
 */
export async function generateAndDownloadPDF(req: GeneratePDFRequest): Promise<string | null> {
  const res = await authFetch('/api/apply/ats-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobTitle: req.jobTitle,
      company: req.company,
      jobDescriptionText: req.jobDescriptionText,
      masterResume: req.masterResume,
      archetype: req.archetype,
    }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({ error: 'Unknown error' }))) as { error: string };
    throw new Error(err.error || `ATS PDF request failed: ${res.status}`);
  }

  const data = (await res.json()) as {
    success: boolean;
    resumeContent: ResumeContent;
    targetJob: { title: string; company: string };
    tokensUsed: number;
    tokenBalance: number | 'unlimited';
  };

  if (!data.success) throw new Error('ATS PDF generation failed');

  if (req.download !== false) {
    downloadATSPDF(data.resumeContent, `${req.masterResume.fullName}_${req.company}`);
    return null;
  }

  return previewATSPDF(data.resumeContent);
}
