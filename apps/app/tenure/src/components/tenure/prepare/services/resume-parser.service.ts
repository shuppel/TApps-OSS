/**
 * Resume Parser Service v2 - Multi-model with parallel parsing
 *
 * Client-side service for resume parsing. Supports:
 *   - Regular JSON response (non-streaming)
 *   - Parallel vs single mode selection
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'
import type {
  ParsedResumeSections,
  ExtractedKeywords,
} from '../../../../schemas/tenure/prepare.schema';

// ============================================================================
// REQUEST/RESPONSE TYPES
// ============================================================================

export interface ParseResumeRequest {
  content: string;
  contentType: 'text' | 'pdf' | 'docx';
  fileName?: string;
}

export interface ParseResumeResponse {
  success: boolean;
  parsed: ParsedResumeSections;
  keywords: ExtractedKeywords;
  extractedText?: string;
  confidence?: number;
  error?: string;
  errors?: string[];
  model?: string;
  durationMs?: number;
}

// ============================================================================
// NON-STREAMING API
// ============================================================================

/**
 * Parse resume using the v2 multi-model API.
 * Defaults to parallel mode with Fireworks.ai.
 */
export async function parseResume(
  request: ParseResumeRequest,
  options?: { mode?: 'parallel' | 'single' }
): Promise<ParseResumeResponse> {
  const mode = options?.mode ?? 'parallel';

  try {
    const response = await authFetch(`/api/resume/parse?mode=${mode}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const contentType = response.headers.get('content-type') || '';
      let errorMessage: string | undefined;

      if (contentType.includes('application/json')) {
        const errorData = await response.json().catch(() => ({}));
        errorMessage = errorData.error || errorData.message;
      } else {
        const errorText = await response.text().catch(() => '');
        errorMessage = errorText || undefined;
      }

      logger.resume.error('Resume parse API error:', {
        status: response.status,
        error: errorMessage,
      });
      throw new Error(errorMessage || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data: ParseResumeResponse = await response.json();

    if (!data.success && data.error) {
      logger.resume.error('Resume parsing failed:', { error: data.error });
    }

    return data;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    const isAuthError =
      /invalid session|session expired|authentication required|unauthorized|invalid token|session_expired|invalid_session|invalid_token/i.test(
        message
      );

    if (isAuthError) {
      logger.resume.warn('Resume parse auth error:', { message });
    } else {
      logger.resume.error('Resume parsing exception:', error);
    }

    return {
      success: false,
      parsed: {
        experience: [],
        education: [],
        skills: [],
        certifications: [],
      } as ParsedResumeSections,
      keywords: {
        technical: [],
        soft: [],
        industry: [],
        tools: [],
      } as ExtractedKeywords,
      error: message,
    };
  }
}

// ============================================================================
// FILE EXTRACTION
// ============================================================================

/**
 * Extract text from PDF/DOCX (preprocessing before parsing)
 */
export async function extractTextFromFile(file: File): Promise<string> {
  if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
    return await file.text();
  }

  const formData = new FormData();
  formData.append('file', file);

  const response = await authFetch('/api/resume/extract-text', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Text extraction failed');
  }

  const data = await response.json();
  return data.text || '';
}

// ============================================================================
// VALIDATION
// ============================================================================

export function validateResumeContent(content: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!content || content.trim().length === 0) {
    errors.push('Resume content is empty');
  }

  if (content.length < 50) {
    errors.push('Resume content is too short (minimum 50 characters)');
  }

  if (content.length > 50000) {
    errors.push('Resume content is too long (maximum 50,000 characters)');
  }

  const hasWorkExperience =
    /experience|employment|work history/i.test(content) ||
    /\b(20\d{2})\s*[-–]\s*(20\d{2}|present)/i.test(content);

  const hasEducation = /education|degree|university|college/i.test(content);
  const hasSkills = /skills|technologies|proficiencies/i.test(content);

  if (!hasWorkExperience && !hasEducation && !hasSkills) {
    errors.push(
      'Content does not appear to be a resume (missing experience, education, or skills sections)'
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
