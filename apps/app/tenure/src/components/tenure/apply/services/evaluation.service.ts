/**
 * Evaluation Service - 6-Block Job Evaluation (A-F)
 *
 * Client-side API caller for job evaluation endpoint.
 * Handles communication, error handling, retry logic, and response parsing.
 *
 * Block A: Role Summary
 * Block B: CV Match (exact line citations + gap mitigation)
 * Block C: Level Strategy
 * Block D: Comp Research
 * Block E: Personalization Plan
 * Block F: Interview Prep (STAR + Reflection)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  JobEvaluation,
  RoleSummaryBlock,
  CVMatchBlock,
  LevelStrategyBlock,
  CompResearchBlock,
  PersonalizationBlock,
  InterviewPrepBlock,
  EvaluationBlock,
} from '../../../../schemas/tenure';
import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'

const log = logger.create('Apply:Eval');

// ============================================================================
// TYPES
// ============================================================================

export interface EvaluationRequest {
  jobId: string;
  jobTitle: string;
  company: string;
  jobDescriptionText: string;
  jobUrl?: string;

  // Resume context
  masterResume: {
    summary?: string;
    experiences: {
      id: string;
      company: string;
      title: string;
      dates: string;
      bullets: string[];
      skills?: string[];
    }[];
    education: {
      institution: string;
      degree: string;
      field?: string;
      graduationDate?: string;
    }[];
    skills: string[];
    certifications?: string[];
  };

  // Options
  quickMode?: boolean; // Only blocks A+B
  includeCompResearch?: boolean; // Default: true
  targetLevel?: string; // For level strategy guidance
  location?: string; // For comp research
}

export interface QuickEvaluationResponse {
  success: boolean;
  roleSummary: RoleSummaryBlock;
  cvMatch: CVMatchBlock;
  fitScore: number;
  processingTime: number;
  tokensUsed: number;
}

export interface FullEvaluationResponse {
  success: boolean;
  evaluation: JobEvaluation;
  processingTime: number;
}

export interface EvaluationProgress {
  currentBlock: EvaluationBlock;
  completedBlocks: EvaluationBlock[];
  percentComplete: number;
  message: string;
}

export interface EvaluationError {
  error: string;
  code: string;
  details?: unknown;
}

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class EvaluationServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'EvaluationServiceError';
  }
}

// ============================================================================
// EVALUATION SERVICE
// ============================================================================

export class EvaluationService {
  private readonly apiEndpoint: string;
  private readonly apiKey?: string;

  constructor(apiEndpoint: string = '/api/apply/evaluate', apiKey?: string) {
    this.apiEndpoint = apiEndpoint;
    this.apiKey = apiKey;
  }

  /**
   * Run full 6-block evaluation (A-F)
   */
  async evaluate(request: EvaluationRequest): Promise<JobEvaluation> {
    try {
      const headers = this.buildHeaders();

      const response = await authFetch(this.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...request, quickMode: false }),
      });

      if (!response.ok) {
        const errorData: EvaluationError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new EvaluationServiceError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      const data: FullEvaluationResponse = await response.json();

      if (!data.success) {
        throw new EvaluationServiceError('Evaluation failed', 'EVALUATION_FAILED', 500);
      }

      log.info('Full evaluation completed', {
        jobId: request.jobId,
        fitScore: data.evaluation.fitScore,
        processingTime: data.processingTime,
        tokensUsed: data.evaluation.tokensUsed,
      });

      return data.evaluation;
    } catch (error) {
      if (error instanceof EvaluationServiceError) {
        throw error;
      }

      throw new EvaluationServiceError(
        error instanceof Error ? error.message : 'Failed to evaluate job',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * Run quick evaluation (blocks A+B only)
   * Cheaper, faster, for initial screening
   */
  async quickEvaluate(request: EvaluationRequest): Promise<QuickEvaluationResponse> {
    try {
      const headers = this.buildHeaders();

      const response = await authFetch(this.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...request, quickMode: true }),
      });

      if (!response.ok) {
        const errorData: EvaluationError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new EvaluationServiceError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      const data: QuickEvaluationResponse = await response.json();

      if (!data.success) {
        throw new EvaluationServiceError('Quick evaluation failed', 'EVALUATION_FAILED', 500);
      }

      log.info('Quick evaluation completed', {
        jobId: request.jobId,
        fitScore: data.fitScore,
        processingTime: data.processingTime,
        tokensUsed: data.tokensUsed,
      });

      return data;
    } catch (error) {
      if (error instanceof EvaluationServiceError) {
        throw error;
      }

      throw new EvaluationServiceError(
        error instanceof Error ? error.message : 'Failed to quick-evaluate job',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * Run evaluation with progress streaming
   * Uses Server-Sent Events (SSE) for real-time progress updates
   */
  async evaluateWithProgress(
    request: EvaluationRequest,
    onProgress: (progress: EvaluationProgress) => void
  ): Promise<JobEvaluation> {
    return new Promise((resolve, reject) => {
      const eventSource = new EventSource(
        `${this.apiEndpoint}/stream?jobId=${encodeURIComponent(request.jobId)}`
      );

      let finalEvaluation: JobEvaluation | null = null;

      eventSource.addEventListener('progress', (event) => {
        try {
          const progress: EvaluationProgress = JSON.parse(event.data);
          onProgress(progress);
        } catch (error) {
          log.warn('Failed to parse progress event', { error });
        }
      });

      eventSource.addEventListener('complete', (event) => {
        try {
          const data: FullEvaluationResponse = JSON.parse(event.data);
          finalEvaluation = data.evaluation;
          eventSource.close();
          resolve(finalEvaluation);
        } catch (error) {
          eventSource.close();
          reject(
            new EvaluationServiceError(
              'Failed to parse completion event',
              'PARSE_ERROR',
              500,
              error
            )
          );
        }
      });

      eventSource.addEventListener('error', (event) => {
        eventSource.close();

        if (finalEvaluation) {
          resolve(finalEvaluation);
        } else {
          reject(new EvaluationServiceError('Evaluation stream error', 'STREAM_ERROR', 500, event));
        }
      });

      // Start the evaluation
      fetch(this.apiEndpoint, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({ ...request, quickMode: false, stream: true }),
      }).catch((error) => {
        eventSource.close();
        reject(
          new EvaluationServiceError(
            error instanceof Error ? error.message : 'Failed to start evaluation',
            'NETWORK_ERROR',
            0
          )
        );
      });
    });
  }

  /**
   * Regenerate a specific evaluation block
   * Useful for refining individual blocks without re-running entire evaluation
   */
  async regenerateBlock(
    evaluationId: string,
    block: EvaluationBlock
  ): Promise<
    | RoleSummaryBlock
    | CVMatchBlock
    | LevelStrategyBlock
    | CompResearchBlock
    | PersonalizationBlock
    | InterviewPrepBlock
  > {
    try {
      const headers = this.buildHeaders();

      const response = await authFetch(`${this.apiEndpoint}/${evaluationId}/block/${block}`, {
        method: 'POST',
        headers,
      });

      if (!response.ok) {
        const errorData: EvaluationError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new EvaluationServiceError(
          errorData.error,
          errorData.code,
          response.status,
          errorData.details
        );
      }

      const data = await response.json();

      log.info('Block regenerated', { evaluationId, block });

      return data.block;
    } catch (error) {
      if (error instanceof EvaluationServiceError) {
        throw error;
      }

      throw new EvaluationServiceError(
        error instanceof Error ? error.message : 'Failed to regenerate block',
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
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const evaluationService = new EvaluationService();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Prepare evaluation request from master resume and job data
 */
export function prepareEvaluationRequest(
  jobId: string,
  jobTitle: string,
  company: string,
  jobDescriptionText: string,
  masterResume: {
    summary?: string;
    parsedSections: {
      experience: Array<{
        id: string;
        company: string;
        title: string;
        dates: string;
        bullets: string[];
        skills?: string[];
      }>;
      education: Array<{
        institution: string;
        degree: string;
        field?: string;
        graduationDate?: string;
      }>;
      skills: string[];
      certifications?: string[];
    };
  },
  options?: {
    quickMode?: boolean;
    targetLevel?: string;
    location?: string;
    jobUrl?: string;
  }
): EvaluationRequest {
  return {
    jobId,
    jobTitle,
    company,
    jobDescriptionText,
    jobUrl: options?.jobUrl,
    masterResume: {
      summary: masterResume.summary,
      experiences: masterResume.parsedSections.experience,
      education: masterResume.parsedSections.education,
      skills: masterResume.parsedSections.skills,
      certifications: masterResume.parsedSections.certifications,
    },
    quickMode: options?.quickMode,
    targetLevel: options?.targetLevel,
    location: options?.location,
    includeCompResearch: true,
  };
}

/**
 * Calculate fit percentage from evaluation blocks
 */
export function calculateFitScore(cvMatch: CVMatchBlock): number {
  // Simple scoring based on match score and gaps
  let score = cvMatch.overallScore;

  // Penalize for critical gaps
  const criticalGaps = cvMatch.gaps.filter((g) => g.severity === 'critical').length;
  const importantGaps = cvMatch.gaps.filter((g) => g.severity === 'important').length;

  score -= criticalGaps * 15;
  score -= importantGaps * 5;

  // Bonus for strong matches
  const strongMatches = cvMatch.strongMatches.filter((m) => m.confidence > 0.8).length;
  score += Math.min(strongMatches * 2, 10);

  return Math.max(0, Math.min(100, score));
}

/**
 * Get recommendation based on fit score and evaluation
 */
export function getRecommendation(
  fitScore: number,
  roleSummary: RoleSummaryBlock
): 'strong_apply' | 'apply' | 'consider' | 'skip' {
  const redFlagCount = roleSummary.redFlags.length;

  if (fitScore >= 80 && redFlagCount === 0) {
    return 'strong_apply';
  }

  if (fitScore >= 60 && redFlagCount <= 1) {
    return 'apply';
  }

  if (fitScore >= 40 && redFlagCount <= 2) {
    return 'consider';
  }

  return 'skip';
}
