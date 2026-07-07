/**
 * Parse Modal Types - Shared across ResumeParseModal and its sub-components
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export type ParseStep = 'upload' | 'extract' | 'parse' | 'complete' | 'error';

export type SectionStatus = 'pending' | 'parsing' | 'complete' | 'error';

export interface ParseSectionInfo {
  id: string;
  label: string;
  description: string;
}

export interface SectionProgress {
  id: string;
  label: string;
  status: SectionStatus;
}

export interface ParseResultSummary {
  experienceCount: number;
  skillsCount: number;
  educationCount: number;
  certificationsCount: number;
}

export interface ParseModalTheme {
  colors: {
    primary: string;
    secondary: string;
    text: string;
    textMuted: string;
    textOnPrimary: string;
    background: string;
    surface?: string;
    border: string;
    success: string;
    error: string;
  };
  fonts: {
    body: string;
    heading: string;
  };
}
