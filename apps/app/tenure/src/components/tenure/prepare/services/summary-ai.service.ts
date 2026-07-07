/**
 * Summary AI Service - AI-powered professional summary generation
 *
 * Handles communication with the summary generation API endpoint.
 * Generates multiple tone variants of professional summaries based on
 * career highlights and target role information.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'

// ============================================================================
// TYPES
// ============================================================================

export interface SummaryGenerationRequest {
  roleTarget: string;
  keyStrengths: string[];
  topAchievement: string;
  yearsExperience: string;
  differentiator: string;
  tone: 'professional' | 'conversational' | 'technical';
  // Optional context from master resume
  existingSummary?: string;
  skills?: string[];
  experienceTitles?: string[];
}

export interface SummaryVariant {
  tone: 'professional' | 'conversational' | 'technical';
  summary: string;
  highlights: string[]; // What makes this variant effective
}

export interface SummaryGenerationResponse {
  success: boolean;
  variants: SummaryVariant[];
  reasoning: string; // AI's explanation of approach
  processingTime: number;
  aiTokensUsed: number;
}

export interface SummaryGenerationError {
  error: string;
  code: string;
  details?: unknown;
}

// ============================================================================
// SUMMARY AI SERVICE
// ============================================================================

export class SummaryAIService {
  private readonly apiEndpoint: string;

  constructor(apiEndpoint: string = '/api/resume/generate-summary') {
    this.apiEndpoint = apiEndpoint;
  }

  /**
   * Generate AI-powered professional summary variants
   */
  async generateSummary(request: SummaryGenerationRequest): Promise<SummaryGenerationResponse> {
    try {
      // Validate request before sending
      const validation = this.validateRequest(request);
      if (!validation.valid) {
        throw new SummaryAIServiceError(validation.errors.join('; '), 'VALIDATION_ERROR', 400);
      }

      const response = await authFetch(this.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        const errorData: SummaryGenerationError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        const errorCode = this.mapHttpStatusToErrorCode(response.status, errorData.code);

        logger.resume.error('Summary generation API error:', {
          status: response.status,
          code: errorCode,
          error: errorData.error,
          details: errorData.details,
        });

        throw new SummaryAIServiceError(
          errorData.error,
          errorCode,
          response.status,
          errorData.details
        );
      }

      const data: SummaryGenerationResponse = await response.json();

      if (!data.success) {
        logger.resume.error('Summary generation failed:', {
          reasoning: data.reasoning,
        });
        throw new SummaryAIServiceError('Summary generation failed', 'GENERATION_FAILED', 500);
      }

      logger.resume.info('Summary generation successful:', {
        variantsGenerated: data.variants.length,
        processingTime: data.processingTime,
        aiTokensUsed: data.aiTokensUsed,
      });

      return data;
    } catch (error) {
      if (error instanceof SummaryAIServiceError) {
        throw error;
      }

      // Network or parsing error
      logger.resume.error('Summary generation exception:', error);
      throw new SummaryAIServiceError(
        error instanceof Error ? error.message : 'Failed to generate summary',
        'NETWORK_ERROR',
        0
      );
    }
  }

  /**
   * Validate summary generation request before sending
   */
  validateRequest(request: SummaryGenerationRequest): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate roleTarget
    if (!request.roleTarget || request.roleTarget.trim().length < 3) {
      errors.push('Role target is required and must be at least 3 characters');
    }

    // Validate keyStrengths
    if (!request.keyStrengths || request.keyStrengths.length === 0) {
      errors.push('At least one key strength is required');
    } else if (request.keyStrengths.length > 3) {
      errors.push('Maximum 3 key strengths allowed');
    } else {
      // Check each strength has content
      const emptyStrengths = request.keyStrengths.filter((s) => !s || s.trim().length === 0);
      if (emptyStrengths.length > 0) {
        errors.push('All key strengths must have content');
      }
    }

    // Validate topAchievement
    if (!request.topAchievement || request.topAchievement.trim().length < 20) {
      errors.push('Top achievement is required and must be at least 20 characters');
    }

    // Validate yearsExperience
    if (!request.yearsExperience || request.yearsExperience.trim().length === 0) {
      errors.push('Years of experience is required');
    }

    // Validate differentiator
    if (!request.differentiator || request.differentiator.trim().length === 0) {
      errors.push('Differentiator is required');
    }

    // Validate tone
    if (!request.tone) {
      errors.push('Tone is required');
    } else if (!['professional', 'conversational', 'technical'].includes(request.tone)) {
      errors.push('Tone must be professional, conversational, or technical');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Map HTTP status codes to error codes
   */
  private mapHttpStatusToErrorCode(status: number, apiErrorCode?: string): string {
    if (apiErrorCode && apiErrorCode !== 'UNKNOWN_ERROR') {
      return apiErrorCode;
    }

    switch (status) {
      case 401:
        return 'UNAUTHORIZED';
      case 429:
        return 'RATE_LIMIT_EXCEEDED';
      case 400:
        return 'VALIDATION_ERROR';
      case 500:
      case 502:
      case 503:
      case 504:
        return 'GENERATION_FAILED';
      default:
        return 'GENERATION_FAILED';
    }
  }
}

/**
 * Custom error class for summary AI service
 */
export class SummaryAIServiceError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number,
    public details?: unknown
  ) {
    super(message);
    this.name = 'SummaryAIServiceError';
  }

  /**
   * Check if error is retryable
   */
  isRetryable(): boolean {
    return this.statusCode >= 500 || this.code === 'NETWORK_ERROR';
  }

  /**
   * Get user-friendly error message
   */
  getUserMessage(): string {
    switch (this.code) {
      case 'MISSING_API_KEY':
        return 'API key not configured. Please contact support.';
      case 'VALIDATION_ERROR':
        return 'Please check your input and try again.';
      case 'NETWORK_ERROR':
        return 'Network error. Please check your connection and try again.';
      case 'GENERATION_FAILED':
        return 'Failed to generate summary. Please try again.';
      case 'RATE_LIMIT_EXCEEDED':
        return 'Too many requests. Please wait a moment and try again.';
      case 'UNAUTHORIZED':
        return 'Your session has expired. Please sign in again.';
      default:
        return this.message;
    }
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Create a summary generation request from master resume data
 */
export function prepareSummaryRequest(
  options: {
    roleTarget: string;
    keyStrengths: string[];
    topAchievement: string;
    yearsExperience: string;
    differentiator: string;
    tone: 'professional' | 'conversational' | 'technical';
  },
  masterResumeContext?: {
    summary?: string;
    skills?: string[];
    experienceTitles?: string[];
  }
): SummaryGenerationRequest {
  return {
    roleTarget: options.roleTarget,
    keyStrengths: options.keyStrengths,
    topAchievement: options.topAchievement,
    yearsExperience: options.yearsExperience,
    differentiator: options.differentiator,
    tone: options.tone,
    existingSummary: masterResumeContext?.summary,
    skills: masterResumeContext?.skills,
    experienceTitles: masterResumeContext?.experienceTitles,
  };
}

/**
 * Estimate cost of summary generation
 */
export function estimateSummaryCost(request: SummaryGenerationRequest): {
  estimatedTokens: number;
  estimatedCostUSD: number;
} {
  // Rough estimate:
  // - Input fields: ~200 tokens base
  // - Each key strength: ~50 tokens
  // - Top achievement: ~100 tokens
  // - Context (existing summary, skills, titles): ~300 tokens
  // - Overhead for 3 variants: ~400 tokens

  const baseTokens = 200;
  const strengthTokens = (request.keyStrengths?.length || 0) * 50;
  const achievementTokens = 100;
  const contextTokens =
    (request.existingSummary ? 150 : 0) +
    (request.skills?.length || 0) * 10 +
    (request.experienceTitles?.length || 0) * 20;
  const variantTokens = 400; // For generating 3 variants

  const totalTokens =
    baseTokens + strengthTokens + achievementTokens + contextTokens + variantTokens;

  // Claude Haiku pricing: ~$0.25 per 1M input tokens, ~$1.25 per 1M output tokens
  // Assuming 60/40 split (input/output), average ~$0.65 per 1M tokens = $0.00000065 per token
  const estimatedCostUSD = totalTokens * 0.00000065;

  return {
    estimatedTokens: totalTokens,
    estimatedCostUSD: Math.max(estimatedCostUSD, 0.005), // Minimum $0.005
  };
}

/**
 * Select best summary variant based on context
 */
export function selectBestVariant(
  variants: SummaryVariant[],
  preferredTone?: 'professional' | 'conversational' | 'technical'
): SummaryVariant | null {
  if (!variants || variants.length === 0) {
    return null;
  }

  // If preferred tone specified, find matching variant
  if (preferredTone) {
    const matching = variants.find((v) => v.tone === preferredTone);
    if (matching) {
      return matching;
    }
  }

  // Default to professional tone
  const professional = variants.find((v) => v.tone === 'professional');
  if (professional) {
    return professional;
  }

  // Fallback to first variant
  return variants[0];
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const summaryAIService = new SummaryAIService();
