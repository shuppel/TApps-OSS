/**
 * Tenure Hit List Schema - Strategic Company Profiles
 *
 * Data model for the curated company hit list within Tenure Apply.
 * Aggregates top employers by industry, rankings (Inc 500, Fortune, etc.),
 * and workplace culture ratings.
 *
 * @module schemas/tenure/hitlist
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';

// =============================================================================
// SALARY RANGE
// =============================================================================

export interface CompanySalaryRange {
  role: string;
  min: number;
  max: number;
  currency: string;
  period: 'yearly' | 'monthly' | 'hourly';
  source: string;
}

export const CompanySalaryRangeSchema = z.object({
  role: z.string(),
  min: z.number().int().min(0),
  max: z.number().int().min(0),
  currency: z.string(),
  period: z.enum(['yearly', 'monthly', 'hourly']),
  source: z.string(),
});

// =============================================================================
// COMPANY RATINGS
// =============================================================================

export interface CompanyRatings {
  /** Overall employer rating (1.0 - 5.0) */
  overall: number;
  /** Workplace culture score */
  culture?: number;
  /** Compensation & benefits score */
  compensation?: number;
  /** Work-life balance score */
  workLifeBalance?: number;
  /** Career growth & development score */
  careerGrowth?: number;
  /** Diversity, equity & inclusion score */
  diversity?: number;
  /** Number of reviews the rating is based on (approximate) */
  reviewCount?: number;
}

export const CompanyRatingsSchema = z.object({
  overall: z.number().min(0).max(5),
  culture: z.number().min(0).max(5).optional(),
  compensation: z.number().min(0).max(5).optional(),
  workLifeBalance: z.number().min(0).max(5).optional(),
  careerGrowth: z.number().min(0).max(5).optional(),
  diversity: z.number().min(0).max(5).optional(),
  reviewCount: z.number().int().min(0).optional(),
});

// =============================================================================
// INTERVIEW DIFFICULTY
// =============================================================================

export type InterviewDifficulty = 'easy' | 'average' | 'difficult' | 'very-difficult';

export const InterviewDifficultySchema = z.enum(['easy', 'average', 'difficult', 'very-difficult']);

// =============================================================================
// COMPANY BADGES
// =============================================================================

export type CompanyBadge =
  | 'inc500-2026'
  | 'inc5000-2026'
  | 'fortune-100'
  | 'fortune-500'
  | 'fortune-best-workplace-2026'
  | 'gptw-certified-2026'
  | 'linkedin-top-company-2026'
  | 'remote-first'
  | 'fast-growing';

export const CompanyBadgeSchema = z.enum([
  'inc500-2026',
  'inc5000-2026',
  'fortune-100',
  'fortune-500',
  'fortune-best-workplace-2026',
  'gptw-certified-2026',
  'linkedin-top-company-2026',
  'remote-first',
  'fast-growing',
]);

// =============================================================================
// COMPANY SIZE
// =============================================================================

export type CompanySize = 'startup' | 'small' | 'mid' | 'large' | 'enterprise';

export const CompanySizeSchema = z.enum(['startup', 'small', 'mid', 'large', 'enterprise']);

// =============================================================================
// REMOTE POLICY
// =============================================================================

export type RemotePolicy = 'remote-first' | 'hybrid' | 'onsite' | 'flexible';

export const RemotePolicySchema = z.enum(['remote-first', 'hybrid', 'onsite', 'flexible']);

// =============================================================================
// COMPANY PROFILE
// =============================================================================

export interface CompanyProfile {
  /** Unique identifier (kebab-case slug) */
  id: string;
  /** Company display name */
  name: string;
  /** Optional logo URL */
  logoUrl?: string;
  /** Primary industry category */
  industry: string;
  /** Sub-industries / verticals */
  subIndustries?: string[];
  /** City, State/Country */
  headquarters: string;
  /** Normalized metro area for filtering */
  metroArea: string;
  /** Size category */
  size: CompanySize;
  /** Human-readable employee count (e.g., "10,000+") */
  employeeCount?: string;
  /** 2-3 sentence company description */
  description: string;
  /** Main corporate website */
  websiteUrl: string;
  /** Direct link to careers/jobs page */
  careersUrl: string;
  /** Aggregated workplace ratings */
  ratings: CompanyRatings;
  /** Recognition badges and rankings */
  badges: CompanyBadge[];
  /** Common roles this company is known for hiring */
  featuredRoles?: string[];
  /** Typical salary ranges for featured roles */
  salaryRanges?: CompanySalaryRange[];
  /** Key benefits and perks */
  benefits?: string[];
  /** Primary tech stack / tools (for tech companies) */
  techStack?: string[];
  /** Remote work policy */
  remotePolicy?: RemotePolicy;
  /** Interview difficulty rating */
  interviewDifficulty?: InterviewDifficulty;
  /** CEO approval percentage (0-100) */
  ceoApproval?: number;
  /** Recommend to friend percentage (0-100) */
  recommendToFriend?: number;
  /** Common positive themes from reviews */
  pros?: string[];
  /** Common negative themes from reviews */
  cons?: string[];
  /** Optional Glassdoor profile URL */
  glassdoorUrl?: string;
  /** Optional LinkedIn company page URL */
  linkedinUrl?: string;
  /** Year founded (if known) */
  foundedYear?: number;
}

export const CompanyProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  logoUrl: z.string().url().optional(),
  industry: z.string(),
  subIndustries: z.array(z.string()).optional(),
  headquarters: z.string(),
  metroArea: z.string(),
  size: CompanySizeSchema,
  employeeCount: z.string().optional(),
  description: z.string(),
  websiteUrl: z.string().url(),
  careersUrl: z.string().url(),
  ratings: CompanyRatingsSchema,
  badges: z.array(CompanyBadgeSchema),
  featuredRoles: z.array(z.string()).optional(),
  salaryRanges: z.array(CompanySalaryRangeSchema).optional(),
  benefits: z.array(z.string()).optional(),
  techStack: z.array(z.string()).optional(),
  remotePolicy: RemotePolicySchema.optional(),
  interviewDifficulty: InterviewDifficultySchema.optional(),
  ceoApproval: z.number().int().min(0).max(100).optional(),
  recommendToFriend: z.number().int().min(0).max(100).optional(),
  pros: z.array(z.string()).optional(),
  cons: z.array(z.string()).optional(),
  glassdoorUrl: z.string().url().optional(),
  linkedinUrl: z.string().url().optional(),
  foundedYear: z.number().int().min(1800).max(2100).optional(),
});

// =============================================================================
// HIT LIST CATEGORY
// =============================================================================

export type HitListCategory =
  | 'all'
  | 'inc500'
  | 'fortune-best-workplace'
  | 'fortune-500'
  | 'fortune-100'
  | 'tech'
  | 'healthcare'
  | 'finance'
  | 'remote-first'
  | 'fast-growing';

export const HitListCategorySchema = z.enum([
  'all',
  'inc500',
  'fortune-best-workplace',
  'fortune-500',
  'fortune-100',
  'tech',
  'healthcare',
  'finance',
  'remote-first',
  'fast-growing',
]);

// =============================================================================
// CATEGORY METADATA
// =============================================================================

export interface HitListCategoryMeta {
  id: HitListCategory;
  label: string;
  count: number;
  description?: string;
}

// =============================================================================
// AGGREGATION SECTION
// =============================================================================

export interface CompanySection {
  id: string;
  title: string;
  subtitle?: string;
  companies: CompanyProfile[];
  categoryId: HitListCategory;
}

// =============================================================================
// BADGE DISPLAY HELPERS
// =============================================================================

export const BADGE_DISPLAY_CONFIG: Record<CompanyBadge, { label: string; color: string }> = {
  'inc500-2026': { label: 'Inc. 500', color: '#F59E0B' },
  'inc5000-2026': { label: 'Inc. 5000', color: '#F59E0B' },
  'fortune-100': { label: 'Fortune 100', color: '#3B82F6' },
  'fortune-500': { label: 'Fortune 500', color: '#60A5FA' },
  'fortune-best-workplace-2026': { label: 'Best Workplace', color: '#10B981' },
  'gptw-certified-2026': { label: 'Great Place to Work', color: '#10B981' },
  'linkedin-top-company-2026': { label: 'LinkedIn Top Co', color: '#0077B5' },
  'remote-first': { label: 'Remote First', color: '#8B5CF6' },
  'fast-growing': { label: 'Fast Growing', color: '#EC4899' },
};

export function getBadgeLabel(badge: CompanyBadge): string {
  return BADGE_DISPLAY_CONFIG[badge]?.label || badge;
}

export function getBadgeColor(badge: CompanyBadge): string {
  return BADGE_DISPLAY_CONFIG[badge]?.color || '#6B7280';
}

// =============================================================================
// SIZE DISPLAY HELPERS
// =============================================================================

export const SIZE_DISPLAY_LABELS: Record<CompanySize, string> = {
  startup: '< 50 employees',
  small: '50 - 200',
  mid: '200 - 1,000',
  large: '1,000 - 10,000',
  enterprise: '10,000+',
};

export function getSizeLabel(size: CompanySize): string {
  return SIZE_DISPLAY_LABELS[size] || size;
}

// =============================================================================
// REMOTE POLICY DISPLAY HELPERS
// =============================================================================

export const REMOTE_POLICY_LABELS: Record<RemotePolicy, string> = {
  'remote-first': 'Remote First',
  hybrid: 'Hybrid',
  onsite: 'On-site',
  flexible: 'Flexible',
};

export function getRemotePolicyLabel(policy: RemotePolicy): string {
  return REMOTE_POLICY_LABELS[policy] || policy;
}

// =============================================================================
// INTERVIEW DIFFICULTY HELPERS
// =============================================================================

export const INTERVIEW_DIFFICULTY_LABELS: Record<InterviewDifficulty, string> = {
  easy: 'Easy',
  average: 'Average',
  difficult: 'Difficult',
  'very-difficult': 'Very Difficult',
};

export function getInterviewDifficultyLabel(difficulty: InterviewDifficulty): string {
  return INTERVIEW_DIFFICULTY_LABELS[difficulty] || difficulty;
}

export const INTERVIEW_DIFFICULTY_COLORS: Record<InterviewDifficulty, string> = {
  easy: '#10B981',
  average: '#F59E0B',
  difficult: '#EF4444',
  'very-difficult': '#7C3AED',
};

export function getInterviewDifficultyColor(difficulty: InterviewDifficulty): string {
  return INTERVIEW_DIFFICULTY_COLORS[difficulty] || '#6B7280';
}
