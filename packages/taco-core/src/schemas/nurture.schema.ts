/**
 * Nurture - Zod Schemas
 *
 * Type definitions and validation schemas for the Nurture relationship
 * cultivation app. Based on Dunbar's Number theory with 6 social layers.
 *
 * Dunbar Layers:
 *   0 - Loved Ones (0-5 people): Intimate core, daily support
 *   1 - Inner Circle (5-15 people): Close friends, sympathy group
 *   2 - Clan (15-50 people): Good friends, affinity group
 *   3 - Tribe (50-150 people): Casual friends, active band
 *   4 - Acquaintances (150-500 people): Known faces, mega-band
 *   5 - Social Nebula (500-1500 people): Recognized names
 *   6 - Graveyard/Hidden: Contacts explicitly hidden from layers
 *
 * Copyright (c) 2026 Thoughtful App Co. All rights reserved.
 */

import { z } from 'zod';

// =============================================================================
// ENUMS & CONSTANTS - Dunbar Layers
// =============================================================================

/**
 * Dunbar layer numbers (0-6)
 * Layer 6 is special: the "Graveyard" for hidden/deprioritized contacts
 */
export const DunbarLayerSchema = z.number().min(0).max(6);
export type DunbarLayer = z.infer<typeof DunbarLayerSchema>;

/**
 * Dunbar layer metadata for UI rendering
 * Based on Robin Dunbar's research on social group sizes
 */
export interface DunbarLayerMeta {
  /** Layer number (0-6) */
  layer: number;
  /** Human-readable name */
  name: string;
  /** Layer description */
  description: string;
  /** Minimum capacity (inclusive) */
  minCapacity: number;
  /** Maximum capacity (inclusive) */
  maxCapacity: number;
  /** Theme color (hex) */
  color: string;
  /** Background color with opacity */
  bgColor: string;
  /** Phosphor icon name */
  icon: string;
  /** Suggested check-in frequency in days */
  suggestedCheckInDays: number;
}

/**
 * Dunbar layer configuration with capacity limits and UI metadata
 */
export const DUNBAR_LAYERS: Record<number, DunbarLayerMeta> = {
  0: {
    layer: 0,
    name: 'Loved Ones',
    description: 'Your intimate core - people you would turn to in a crisis',
    minCapacity: 0,
    maxCapacity: 5,
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.15)',
    icon: 'Heart',
    suggestedCheckInDays: 2,
  },
  1: {
    layer: 1,
    name: 'Inner Circle',
    description: 'Close friends and family - your sympathy group',
    minCapacity: 5,
    maxCapacity: 15,
    color: '#F97316',
    bgColor: 'rgba(249, 115, 22, 0.15)',
    icon: 'Users',
    suggestedCheckInDays: 7,
  },
  2: {
    layer: 2,
    name: 'Clan',
    description: 'Good friends you see regularly - your affinity group',
    minCapacity: 15,
    maxCapacity: 50,
    color: '#EAB308',
    bgColor: 'rgba(234, 179, 8, 0.15)',
    icon: 'UsersThree',
    suggestedCheckInDays: 14,
  },
  3: {
    layer: 3,
    name: 'Tribe',
    description: 'Casual friends and acquaintances - your active band',
    minCapacity: 50,
    maxCapacity: 150,
    color: '#22C55E',
    bgColor: 'rgba(34, 197, 94, 0.15)',
    icon: 'UsersFour',
    suggestedCheckInDays: 30,
  },
  4: {
    layer: 4,
    name: 'Acquaintances',
    description: 'People you know by face and name - your mega-band',
    minCapacity: 150,
    maxCapacity: 500,
    color: '#3B82F6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
    icon: 'AddressBook',
    suggestedCheckInDays: 90,
  },
  5: {
    layer: 5,
    name: 'Social Nebula',
    description: 'Recognized names and faces - weak ties with potential',
    minCapacity: 500,
    maxCapacity: 1500,
    color: '#8B5CF6',
    bgColor: 'rgba(139, 92, 246, 0.15)',
    icon: 'Globe',
    suggestedCheckInDays: 180,
  },
  6: {
    layer: 6,
    name: 'Graveyard',
    description: 'Hidden contacts - not actively cultivated',
    minCapacity: 0,
    maxCapacity: Infinity,
    color: '#6B7280',
    bgColor: 'rgba(107, 114, 128, 0.15)',
    icon: 'Archive',
    suggestedCheckInDays: 365,
  },
};

/**
 * Get layer metadata by layer number
 */
export function getLayerMeta(layer: number): DunbarLayerMeta {
  return DUNBAR_LAYERS[layer] ?? DUNBAR_LAYERS[6];
}

/**
 * Get layer name by layer number
 */
export function getLayerName(layer: number): string {
  return getLayerMeta(layer).name;
}

/**
 * Check if a layer is at or over capacity
 */
export function isLayerOverCapacity(layer: number, currentCount: number): boolean {
  const meta = getLayerMeta(layer);
  return currentCount >= meta.maxCapacity;
}

/**
 * Get the number of contacts that exceed layer capacity
 */
export function getLayerOverage(layer: number, currentCount: number): number {
  const meta = getLayerMeta(layer);
  return Math.max(0, currentCount - meta.maxCapacity);
}

// =============================================================================
// ENUMS & CONSTANTS - Relationship Classification
// =============================================================================

/**
 * Primary relationship type classification
 */
export const RelationshipTypeSchema = z.enum(['FAMILY', 'FRIEND', 'BUSINESS']);
export type RelationshipType = z.infer<typeof RelationshipTypeSchema>;

/** Relationship type UI metadata */
export const RELATIONSHIP_TYPE_CONFIG: Record<
  RelationshipType,
  { label: string; color: string; icon: string }
> = {
  FAMILY: { label: 'Family', color: '#EF4444', icon: 'House' },
  FRIEND: { label: 'Friend', color: '#22C55E', icon: 'Smiley' },
  BUSINESS: { label: 'Business', color: '#3B82F6', icon: 'Briefcase' },
};

/**
 * Family relationship tier (nuclear to extended)
 */
export const FamilyTierSchema = z.enum(['NUCLEAR', 'SECONDARY', 'TERTIARY']);
export type FamilyTier = z.infer<typeof FamilyTierSchema>;

/** Family tier UI metadata */
export const FAMILY_TIER_CONFIG: Record<
  FamilyTier,
  { label: string; description: string; examples: string }
> = {
  NUCLEAR: {
    label: 'Nuclear Family',
    description: 'Immediate family members',
    examples: 'Parents, siblings, spouse, children',
  },
  SECONDARY: {
    label: 'Secondary Family',
    description: 'Close extended family',
    examples: 'Grandparents, aunts, uncles, first cousins',
  },
  TERTIARY: {
    label: 'Extended Family',
    description: 'Distant relatives',
    examples: 'Second cousins, great-aunts, in-laws',
  },
};

/**
 * Business relationship tier
 */
export const BusinessTierSchema = z.enum(['CONTACT', 'ACQUAINTANCE', 'COWORKER', 'CLIENT']);
export type BusinessTier = z.infer<typeof BusinessTierSchema>;

/** Business tier UI metadata */
export const BUSINESS_TIER_CONFIG: Record<BusinessTier, { label: string; description: string }> = {
  CONTACT: { label: 'Contact', description: 'Professional contact, minimal interaction' },
  ACQUAINTANCE: { label: 'Acquaintance', description: 'Know professionally, occasional contact' },
  COWORKER: { label: 'Coworker', description: 'Work together regularly' },
  CLIENT: { label: 'Client', description: 'Business relationship, provide services to' },
};

/**
 * Connection origin - how you met this person (orthogonal to Dunbar layers)
 */
export const ConnectionOriginSchema = z.enum([
  'FAMILY_FRIEND',
  'NEIGHBOR',
  'SCHOOL',
  'HOBBY_SPORTS',
  'WORK',
  'ONLINE',
  'EVENT',
  'MUTUAL_FRIEND',
  'OTHER',
]);
export type ConnectionOrigin = z.infer<typeof ConnectionOriginSchema>;

/** Connection origin UI metadata */
export const CONNECTION_ORIGIN_CONFIG: Record<
  ConnectionOrigin,
  { label: string; icon: string; placeholder: string }
> = {
  FAMILY_FRIEND: { label: 'Family Friend', icon: 'House', placeholder: '' },
  NEIGHBOR: { label: 'Neighbor', icon: 'MapPin', placeholder: 'Neighborhood or address' },
  SCHOOL: { label: 'School', icon: 'GraduationCap', placeholder: 'School name' },
  HOBBY_SPORTS: { label: 'Hobby/Sports', icon: 'Basketball', placeholder: 'Activity or club name' },
  WORK: { label: 'Work', icon: 'Briefcase', placeholder: 'Company name' },
  ONLINE: { label: 'Online', icon: 'Globe', placeholder: 'Platform or community' },
  EVENT: { label: 'Event', icon: 'CalendarBlank', placeholder: 'Event name' },
  MUTUAL_FRIEND: { label: 'Mutual Friend', icon: 'UsersFour', placeholder: 'Friend name' },
  OTHER: { label: 'Other', icon: 'DotsThree', placeholder: 'How you met' },
};

/**
 * Cultivation goal - user's intent for this relationship
 */
export const CultivationGoalSchema = z.enum([
  'MAINTAIN',
  'STRENGTHEN',
  'RECONNECT',
  'DEPRIORITIZE',
]);
export type CultivationGoal = z.infer<typeof CultivationGoalSchema>;

/** Cultivation goal UI metadata */
export const CULTIVATION_GOAL_CONFIG: Record<
  CultivationGoal,
  { label: string; description: string; color: string; icon: string }
> = {
  MAINTAIN: {
    label: 'Maintain',
    description: 'Keep at current level of connection',
    color: '#22C55E',
    icon: 'Equals',
  },
  STRENGTHEN: {
    label: 'Strengthen',
    description: 'Invest more to deepen this relationship',
    color: '#3B82F6',
    icon: 'TrendUp',
  },
  RECONNECT: {
    label: 'Reconnect',
    description: 'Revive a relationship that has faded',
    color: '#F97316',
    icon: 'ArrowsClockwise',
  },
  DEPRIORITIZE: {
    label: 'Deprioritize',
    description: 'Reduce investment in this relationship',
    color: '#6B7280',
    icon: 'TrendDown',
  },
};

/**
 * Quick sort status for initial contact triage
 */
export const QuickSortStatusSchema = z.enum(['not_sorted', 'sorted', 'hidden']);
export type QuickSortStatus = z.infer<typeof QuickSortStatusSchema>;

/**
 * Close enough to visit indicator
 */
export const VisitProximitySchema = z.enum(['YES', 'NO', 'SOMETIMES']);
export type VisitProximity = z.infer<typeof VisitProximitySchema>;

// =============================================================================
// ENUMS & CONSTANTS - Interactions
// =============================================================================

/**
 * Interaction type for logging contact events
 */
export const InteractionTypeSchema = z.enum([
  'face-to-face',
  'call',
  'text',
  'video',
  'email',
  'social-media',
  'other',
]);
export type InteractionType = z.infer<typeof InteractionTypeSchema>;

/** Interaction type UI metadata */
export const INTERACTION_TYPE_CONFIG: Record<
  InteractionType,
  { label: string; icon: string; typicalDurationMinutes: number }
> = {
  'face-to-face': { label: 'In Person', icon: 'Users', typicalDurationMinutes: 60 },
  call: { label: 'Phone Call', icon: 'Phone', typicalDurationMinutes: 15 },
  text: { label: 'Text/Message', icon: 'ChatCircle', typicalDurationMinutes: 5 },
  video: { label: 'Video Call', icon: 'VideoCamera', typicalDurationMinutes: 30 },
  email: { label: 'Email', icon: 'Envelope', typicalDurationMinutes: 10 },
  'social-media': { label: 'Social Media', icon: 'At', typicalDurationMinutes: 5 },
  other: { label: 'Other', icon: 'DotsThree', typicalDurationMinutes: 15 },
};

/**
 * Common platforms for interaction tracking
 */
export const INTERACTION_PLATFORMS = [
  'WhatsApp',
  'iMessage',
  'Signal',
  'Telegram',
  'Messenger',
  'Instagram',
  'Twitter/X',
  'LinkedIn',
  'Slack',
  'Discord',
  'Zoom',
  'Google Meet',
  'Teams',
  'FaceTime',
] as const;

// =============================================================================
// ENUMS & CONSTANTS - Recurring Patterns
// =============================================================================

/**
 * Recurrence frequency for recurring interaction patterns
 */
export const NurtureRecurrenceFrequencySchema = z.enum([
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'custom',
]);
export type NurtureRecurrenceFrequency = z.infer<typeof NurtureRecurrenceFrequencySchema>;

/** Recurrence frequency UI metadata */
export const RECURRENCE_FREQUENCY_CONFIG: Record<
  NurtureRecurrenceFrequency,
  { label: string; defaultIntervalDays: number }
> = {
  daily: { label: 'Daily', defaultIntervalDays: 1 },
  weekly: { label: 'Weekly', defaultIntervalDays: 7 },
  biweekly: { label: 'Every 2 Weeks', defaultIntervalDays: 14 },
  monthly: { label: 'Monthly', defaultIntervalDays: 30 },
  quarterly: { label: 'Quarterly', defaultIntervalDays: 90 },
  custom: { label: 'Custom', defaultIntervalDays: 7 },
};

// =============================================================================
// ENUMS & CONSTANTS - Ranking System
// =============================================================================

/**
 * Ranking algorithm type for Would You Rather sessions
 */
export const RankingAlgorithmSchema = z.enum(['mergesort', 'swiss-tournament']);
export type RankingAlgorithm = z.infer<typeof RankingAlgorithmSchema>;

/**
 * Ranking session phase
 */
export const RankingPhaseSchema = z.enum(['sorting', 'completed']);
export type RankingPhase = z.infer<typeof RankingPhaseSchema>;

/**
 * Ranking session status
 */
export const RankingStatusSchema = z.enum(['active', 'paused', 'completed', 'abandoned']);
export type RankingStatus = z.infer<typeof RankingStatusSchema>;

/** Ranking status UI metadata */
export const RANKING_STATUS_CONFIG: Record<
  RankingStatus,
  { label: string; color: string; icon: string }
> = {
  active: { label: 'In Progress', color: '#3B82F6', icon: 'Play' },
  paused: { label: 'Paused', color: '#F59E0B', icon: 'Pause' },
  completed: { label: 'Completed', color: '#22C55E', icon: 'CheckCircle' },
  abandoned: { label: 'Abandoned', color: '#6B7280', icon: 'X' },
};

/**
 * Question bank for Would You Rather ranking comparisons
 * Questions are designed to reveal intuitive relationship priorities
 */
export const RANKING_QUESTIONS = [
  { id: 'crisis', text: 'Who would you call first in a crisis?' },
  { id: 'celebrate', text: 'Who would you want to celebrate good news with?' },
  { id: 'road_trip', text: 'Who would you rather take a long road trip with?' },
  { id: 'advice', text: 'Who would you go to for important life advice?' },
  { id: 'weekend', text: 'Who would you rather spend a free weekend with?' },
  { id: 'support', text: 'Who would you want supporting you through a difficult time?' },
  { id: 'dinner', text: 'Who would you invite to an intimate dinner party?' },
  { id: 'trust', text: 'Who would you trust with a secret?' },
  { id: 'miss', text: 'Who would you miss more if they moved far away?' },
  { id: 'laugh', text: 'Who makes you laugh more?' },
  { id: 'comfortable', text: 'Who can you be more yourself around?' },
  { id: 'energy', text: 'Who gives you more energy when you spend time together?' },
] as const;

export type RankingQuestionId = (typeof RANKING_QUESTIONS)[number]['id'];

// =============================================================================
// ENUMS & CONSTANTS - Gamification (Volitions & Badges)
// =============================================================================

/**
 * Volition (quest) type categories
 */
export const VolitionTypeSchema = z.enum(['RANKING', 'MAINTENANCE', 'QUALITY', 'DISCOVERY']);
export type VolitionType = z.infer<typeof VolitionTypeSchema>;

/** Volition type UI metadata */
export const VOLITION_TYPE_CONFIG: Record<
  VolitionType,
  { label: string; description: string; color: string }
> = {
  RANKING: {
    label: 'Ranking',
    description: 'Build intuitive understanding of your priorities',
    color: '#8B5CF6',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    description: 'Keep up with relationship touchpoints',
    color: '#22C55E',
  },
  QUALITY: {
    label: 'Quality',
    description: 'Enrich your relationship data',
    color: '#3B82F6',
  },
  DISCOVERY: {
    label: 'Discovery',
    description: 'Learn about Nurture features',
    color: '#F97316',
  },
};

/**
 * Modal type for volition daily prompts
 */
export const ModalTypeSchema = z.enum(['RANKING', 'CONTACT', 'RATE']);
export type ModalType = z.infer<typeof ModalTypeSchema>;

/**
 * Contact filter for volition targeting
 */
export const ContactFilterSchema = z.enum(['LAPSED', 'FREQUENT', 'ALL']);
export type ContactFilter = z.infer<typeof ContactFilterSchema>;

/**
 * NurtureBadge category for achievements
 */
export const BadgeCategorySchema = z.enum(['COMPLETION', 'STREAK', 'ACTION', 'QUALITY']);
export type BadgeCategory = z.infer<typeof BadgeCategorySchema>;

/** NurtureBadge category UI metadata */
export const BADGE_CATEGORY_CONFIG: Record<
  BadgeCategory,
  { label: string; description: string; color: string }
> = {
  COMPLETION: {
    label: 'Completion',
    description: 'Milestone achievements',
    color: '#8B5CF6',
  },
  STREAK: {
    label: 'Streak',
    description: 'Consistency achievements',
    color: '#F97316',
  },
  ACTION: {
    label: 'Action',
    description: 'Relationship action achievements',
    color: '#22C55E',
  },
  QUALITY: {
    label: 'Quality',
    description: 'Data quality achievements',
    color: '#3B82F6',
  },
};

/**
 * NurtureBadge requirement type
 */
export const RequirementTypeSchema = z.enum(['COUNT', 'STREAK', 'COMPLETE_ALL']);
export type RequirementType = z.infer<typeof RequirementTypeSchema>;

// =============================================================================
// ENUMS & CONSTANTS - Import Sources
// =============================================================================

/**
 * Import source type for contact imports
 */
export const ImportSourceTypeSchema = z.enum([
  'manual',
  'vcard',
  'csv',
  'google_contacts',
  'linkedin',
  'apple_contacts',
  'facebook',
  'instagram',
  'twitter',
]);
export type ImportSourceType = z.infer<typeof ImportSourceTypeSchema>;

/** Import source UI metadata */
export const IMPORT_SOURCE_CONFIG: Record<
  ImportSourceType,
  { label: string; icon: string; description: string }
> = {
  manual: { label: 'Manual Entry', icon: 'PencilSimple', description: 'Added by hand' },
  vcard: { label: 'vCard File', icon: 'AddressBook', description: 'Imported from .vcf file' },
  csv: { label: 'CSV File', icon: 'FileText', description: 'Imported from spreadsheet' },
  google_contacts: {
    label: 'Google Contacts',
    icon: 'GoogleLogo',
    description: 'Synced from Google',
  },
  linkedin: { label: 'LinkedIn', icon: 'LinkedinLogo', description: 'Imported from LinkedIn' },
  apple_contacts: {
    label: 'Apple Contacts',
    icon: 'AppleLogo',
    description: 'Synced from iCloud',
  },
  facebook: { label: 'Facebook', icon: 'FacebookLogo', description: 'Imported from Facebook' },
  instagram: { label: 'Instagram', icon: 'InstagramLogo', description: 'Imported from Instagram' },
  twitter: { label: 'Twitter/X', icon: 'TwitterLogo', description: 'Imported from Twitter/X' },
};

// =============================================================================
// ENUMS & CONSTANTS - User Settings
// =============================================================================

/**
 * Day of week for weekly review preference
 */
export const WeekDaySchema = z.enum([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);
export type WeekDay = z.infer<typeof WeekDaySchema>;

/**
 * Privacy level for data sharing
 */
export const PrivacyLevelSchema = z.enum(['full', 'partial', 'minimal']);
export type PrivacyLevel = z.infer<typeof PrivacyLevelSchema>;

/**
 * Data sharing consent level
 */
export const DataSharingLevelSchema = z.enum(['NONE', 'ANONYMIZED', 'FULL']);
export type DataSharingLevel = z.infer<typeof DataSharingLevelSchema>;

// =============================================================================
// CONTACT
// =============================================================================

/**
 * Contact schema - a person in the user's social network
 *
 * Contains all fields from the original Jazz schema plus web-specific additions.
 * Contacts are the core entity in Nurture, representing relationships to cultivate.
 */
export const ContactSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** Original import source ID (for deduplication) */
  sourceId: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Basic Info
  // ---------------------------------------------------------------------------

  /** Contact's display name */
  name: z.string().min(1).max(200),

  /** Phone number (any format accepted) */
  phoneNumber: z.string().max(30).optional(),

  /** Email address */
  email: z.string().email().optional(),

  /** Profile photo URL */
  photoUrl: z.string().url().optional(),

  // ---------------------------------------------------------------------------
  // Dunbar Layer & Behavioral Metrics
  // ---------------------------------------------------------------------------

  /**
   * Current Dunbar layer (0-6)
   * 0 = Loved Ones, 5 = Social Nebula, 6 = Graveyard/Hidden
   */
  dunbarLayer: DunbarLayerSchema.optional(),

  /**
   * Calculated interaction score (0-100)
   * Based on recency, frequency, and quality of interactions
   */
  interactionScore: z.number().min(0).max(100).optional(),

  /** ISO date of last interaction */
  lastInteraction: z.string().optional(),

  /** Average interactions per month */
  interactionFrequency: z.number().min(0).optional(),

  /**
   * Reciprocity score (0-1)
   * 0 = user always initiates, 1 = contact always initiates
   * 0.5 = balanced
   */
  reciprocityScore: z.number().min(0).max(1).optional(),

  /**
   * Contact initiation ratio (0-1)
   * What percentage of interactions does this contact initiate?
   */
  contactInitiationRatio: z.number().min(0).max(1).optional(),

  /** Average response time in seconds (if tracked) */
  averageResponseTime: z.number().min(0).optional(),

  // ---------------------------------------------------------------------------
  // Raw Interaction Counts (for transparency)
  // ---------------------------------------------------------------------------

  /** Total manually logged interactions */
  manualInteractionCount: z.number().min(0).default(0),

  /** Total call duration in minutes (if tracked) */
  totalCallDuration: z.number().min(0).optional(),

  // ---------------------------------------------------------------------------
  // Relationship Classification
  // ---------------------------------------------------------------------------

  /** Primary relationship type */
  relationshipType: RelationshipTypeSchema.optional(),

  /** Whether this contact is family */
  isFamily: z.boolean().default(false),

  /** Family tier if isFamily is true */
  familyTier: FamilyTierSchema.optional(),

  /** Specific family role (e.g., "mother", "cousin") */
  familyRole: z.string().max(50).optional(),

  /** Business tier if relationshipType is BUSINESS */
  businessTier: BusinessTierSchema.optional(),

  /** How you originally met this person */
  connectionOrigin: ConnectionOriginSchema.optional(),

  /**
   * Context details for connectionOrigin
   * e.g., school name, company name, hobby/club name
   */
  connectionContext: z.string().max(200).optional(),

  /** Year you first met (YYYY format) */
  knownSinceYear: z.number().min(1900).max(2100).optional(),

  /** Whether you could visit this person (geographic/relationship depth indicator) */
  closeEnoughToVisit: VisitProximitySchema.optional(),

  // ---------------------------------------------------------------------------
  // User Intent & Manual Overrides
  // ---------------------------------------------------------------------------

  /** User's target layer for this contact (where they want to move them) */
  targetLayer: z.number().min(0).max(5).optional(),

  /** User's cultivation goal for this relationship */
  cultivationGoal: CultivationGoalSchema.optional(),

  /** Freeform notes about this contact */
  notes: z.string().max(2000).optional(),

  /** If true, disable automatic layer placement */
  manualLayerOverride: z.boolean().default(false),

  /** User-locked layer (ignores algorithm if set) */
  lockedLayer: z.number().min(0).max(5).optional(),

  // ---------------------------------------------------------------------------
  // Quality Signals
  // ---------------------------------------------------------------------------

  /** Average quality rating of recent interactions (1-5) */
  qualityRating: z.number().min(1).max(5).optional(),

  /** Force this contact to stay in current layer */
  manuallyPinned: z.boolean().default(false),

  /** ISO date of last manually logged interaction */
  lastManualInteraction: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Ranking (from Would You Rather sessions)
  // ---------------------------------------------------------------------------

  /**
   * Intuitive rank from manual sorting (1 = highest priority)
   * This is separate from interactionScore (algorithmic)
   */
  intuitiveRank: z.number().min(1).optional(),

  /** ISO date when user last ranked this contact */
  intuitiveRankedAt: z.string().optional(),

  /** ID of the ranking session that produced this rank */
  rankingSessionId: z.string().optional(),

  /** Quick sort triage status */
  quickSortStatus: QuickSortStatusSchema.default('not_sorted'),

  /** ISO date when contact was quick-sorted */
  quickSortedAt: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Classification & Tags
  // ---------------------------------------------------------------------------

  /** Vertical classification (deprecated, use relationshipType) */
  vertical: z.enum(['FRIENDS', 'BUSINESS']).optional(),

  /** User-defined tags for grouping */
  tags: z.array(z.string().max(50)).max(20).optional(),

  // ---------------------------------------------------------------------------
  // Metadata
  // ---------------------------------------------------------------------------

  /** ISO datetime when contact was created */
  createdAt: z.string(),

  /** ISO datetime when contact was last updated */
  updatedAt: z.string(),
});
export type Contact = z.infer<typeof ContactSchema>;

// =============================================================================
// INTERACTION
// =============================================================================

/**
 * Interaction schema - a logged contact event
 *
 * Interactions are the primary way users track their relationship activity.
 * Can be linked to recurring patterns for batch logging.
 */
export const InteractionSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** Contact this interaction is with */
  contactId: z.string(),

  /** Contact name (denormalized for display) */
  contactName: z.string(),

  // ---------------------------------------------------------------------------
  // Interaction Details
  // ---------------------------------------------------------------------------

  /** ISO date of the interaction */
  date: z.string(),

  /** Type of interaction */
  type: InteractionTypeSchema,

  /** Duration in minutes */
  duration: z.number().min(0).optional(),

  /** Quality rating (1-5, required for manual entries) */
  quality: z.number().min(1).max(5),

  /** Freeform notes about the interaction */
  notes: z.string().max(2000).optional(),

  /** Platform used (e.g., "WhatsApp", "Zoom") */
  platform: z.string().max(50).optional(),

  /** Location of the interaction */
  location: z.string().max(200).optional(),

  // ---------------------------------------------------------------------------
  // Pattern Linking
  // ---------------------------------------------------------------------------

  /** If logged via a recurring pattern, the pattern ID */
  recurringPatternId: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Source & Metadata
  // ---------------------------------------------------------------------------

  /**
   * How this interaction was logged
   * On web, always 'manual' (no auto-detection)
   */
  source: z.literal('manual').default('manual'),

  /** ISO datetime when interaction was logged */
  createdAt: z.string(),
});
export type Interaction = z.infer<typeof InteractionSchema>;

// =============================================================================
// RECURRING PATTERN (Web-Specific)
// =============================================================================

/**
 * Recurring pattern schema - for batch-logging regular group interactions
 *
 * Examples: "Tuesday Soccer", "Monthly Book Club", "Weekly Family Call"
 * Reduces friction for logging interactions with the same group repeatedly.
 */
export const RecurringPatternSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** Pattern name (e.g., "Tuesday Soccer") */
  name: z.string().min(1).max(100),

  /** Description of the recurring activity */
  description: z.string().max(500).optional(),

  // ---------------------------------------------------------------------------
  // Contacts
  // ---------------------------------------------------------------------------

  /** Contact IDs involved in this recurring activity */
  contactIds: z.array(z.string()).min(1),

  // ---------------------------------------------------------------------------
  // Schedule
  // ---------------------------------------------------------------------------

  /** How often this occurs */
  frequency: NurtureRecurrenceFrequencySchema,

  /** Custom interval in days (for 'custom' frequency) */
  intervalDays: z.number().min(1).optional(),

  /** Day of week (0=Sunday, 6=Saturday) for weekly patterns */
  dayOfWeek: z.number().min(0).max(6).optional(),

  /** Day of month (1-31) for monthly patterns */
  dayOfMonth: z.number().min(1).max(31).optional(),

  /** Time of day (HH:MM format) */
  time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),

  // ---------------------------------------------------------------------------
  // Interaction Defaults
  // ---------------------------------------------------------------------------

  /** Default interaction type when logging */
  defaultType: InteractionTypeSchema,

  /** Default duration in minutes */
  defaultDuration: z.number().min(0).optional(),

  /** Default location */
  defaultLocation: z.string().max(200).optional(),

  /** Default platform */
  defaultPlatform: z.string().max(50).optional(),

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** ISO datetime of last triggered occurrence */
  lastTriggered: z.string().optional(),

  /** ISO datetime of next expected occurrence */
  nextOccurrence: z.string().optional(),

  /** Whether this pattern is currently active */
  isActive: z.boolean().default(true),

  // ---------------------------------------------------------------------------
  // Metadata
  // ---------------------------------------------------------------------------

  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RecurringPattern = z.infer<typeof RecurringPatternSchema>;

// =============================================================================
// RANKING SYSTEM
// =============================================================================

/**
 * Ranking session schema - for Would You Rather layer violation resolution
 *
 * When a Dunbar layer exceeds capacity, users enter a ranking session
 * to decide who stays and who moves to a lower layer.
 *
 * Algorithm: MergeSort for <50 contacts, Swiss Tournament for >50
 */
export const RankingSessionSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** ISO datetime session was created */
  createdAt: z.string(),

  /** ISO datetime session was last updated */
  updatedAt: z.string(),

  /** ISO datetime when session expires (7 days max to prevent stale data) */
  expiresAt: z.string(),

  // ---------------------------------------------------------------------------
  // Context - Which layer violation triggered this session
  // ---------------------------------------------------------------------------

  /** Layer number that exceeded capacity (0-4) */
  violatedLayer: z.number().min(0).max(4),

  /** Human-readable name of violated layer */
  violatedLayerName: z.string(),

  /** Current number of contacts in the layer */
  currentCapacity: z.number().min(0),

  /** Maximum allowed contacts in the layer */
  maxCapacity: z.number().min(0),

  /** Number of contacts that need to move down */
  overageCount: z.number().min(0),

  // ---------------------------------------------------------------------------
  // Algorithm State
  // ---------------------------------------------------------------------------

  /** Sorting algorithm being used */
  algorithm: RankingAlgorithmSchema,

  /** Current phase of the ranking process */
  phase: RankingPhaseSchema,

  /** Contact IDs being ranked in this session */
  contactIds: z.array(z.string()),

  /** Current comparison pair index */
  currentPairIndex: z.number().min(0),

  /** Estimated total comparisons needed (O(n log n)) */
  totalComparisonsNeeded: z.number().min(0),

  /** Number of comparisons completed */
  completedComparisons: z.number().min(0),

  /**
   * Serialized algorithm state for resumability
   * JSON string containing merge sort stack/progress
   */
  algorithmState: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Results
  // ---------------------------------------------------------------------------

  /** Final ordered ranking (contact IDs, best to worst) */
  finalRanking: z.array(z.string()).optional(),

  /** Contact IDs staying in the current layer */
  contactsStaying: z.array(z.string()).optional(),

  /** Contact IDs moving to the next layer down */
  contactsMovingDown: z.array(z.string()).optional(),

  // ---------------------------------------------------------------------------
  // User Experience Tracking
  // ---------------------------------------------------------------------------

  /** Random seed for consistent question rotation */
  questionBankSeed: z.number(),

  /** Number of comparisons skipped (target: <5%) */
  skipCount: z.number().min(0).default(0),

  /** Number of contradictions detected (confirmation bias indicator) */
  contradictionCount: z.number().min(0).default(0),

  // ---------------------------------------------------------------------------
  // Status
  // ---------------------------------------------------------------------------

  /** Current session status */
  status: RankingStatusSchema,

  /** ISO datetime when session was completed */
  completedAt: z.string().optional(),

  /** Total time spent in session in milliseconds */
  totalDurationMs: z.number().min(0).optional(),
});
export type RankingSession = z.infer<typeof RankingSessionSchema>;

/**
 * Comparison schema - a single pairwise comparison decision
 *
 * Records the user's choice when asked "Would you rather..." between two contacts.
 */
export const ComparisonSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** Ranking session this comparison belongs to */
  sessionId: z.string(),

  // ---------------------------------------------------------------------------
  // Contacts Being Compared
  // ---------------------------------------------------------------------------

  /** First contact ID */
  contactAId: z.string(),

  /** Second contact ID */
  contactBId: z.string(),

  /** First contact name (for display/debugging) */
  contactAName: z.string(),

  /** Second contact name (for display/debugging) */
  contactBName: z.string(),

  // ---------------------------------------------------------------------------
  // Decision
  // ---------------------------------------------------------------------------

  /** ID of the chosen contact */
  chosenId: z.string(),

  /** Question ID from RANKING_QUESTIONS */
  questionId: z.string(),

  /** Full question text (stored for analytics) */
  questionText: z.string(),

  // ---------------------------------------------------------------------------
  // Metadata
  // ---------------------------------------------------------------------------

  /** ISO datetime when comparison was made */
  timestamp: z.string(),

  /** Time taken to decide in milliseconds */
  responseTimeMs: z.number().min(0),

  /** Whether user skipped this comparison (counts as tie) */
  wasSkipped: z.boolean().default(false),
});
export type Comparison = z.infer<typeof ComparisonSchema>;

// =============================================================================
// GAMIFICATION - Volitions (Quests)
// =============================================================================

/**
 * Volition schema - active relationship cultivation goals/quests
 *
 * Volitions guide users toward better relationship habits through
 * daily targets, streaks, and badge rewards.
 */
export const VolitionSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** Volition type category */
  type: VolitionTypeSchema,

  /** Display name */
  name: z.string().min(1).max(100),

  /** Description of what this volition accomplishes */
  description: z.string().max(500),

  /** Icon representation (stored but not rendered in UI per project conventions) */
  iconEmoji: z.string().max(4).optional(),

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** Whether this volition is currently active */
  isActive: z.boolean().default(false),

  /** ISO datetime when user started this volition */
  startedAt: z.string().optional(),

  /** ISO datetime when volition was completed */
  completedAt: z.string().optional(),

  /** ISO datetime when volition was paused */
  pausedAt: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Progress Tracking
  // ---------------------------------------------------------------------------

  /** Daily target (actions per day) */
  dailyTarget: z.number().min(1),

  /** Total target if applicable (e.g., "rank 100 contacts") */
  totalTarget: z.number().min(1).optional(),

  /** Current progress toward totalTarget */
  currentProgress: z.number().min(0).default(0),

  // ---------------------------------------------------------------------------
  // Streak Tracking
  // ---------------------------------------------------------------------------

  /** Current consecutive day streak */
  streakCount: z.number().min(0).default(0),

  /** Longest streak achieved */
  longestStreak: z.number().min(0).default(0),

  /** ISO date of last completion (for streak calculation) */
  lastCompletedDate: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Rewards
  // ---------------------------------------------------------------------------

  /** NurtureBadge ID earned upon completion */
  badgeId: z.string().optional(),

  /** Description of reward for motivation */
  rewardDescription: z.string().max(200).optional(),

  // ---------------------------------------------------------------------------
  // Modal Configuration
  // ---------------------------------------------------------------------------

  /** Whether to show daily prompt modal */
  enableDailyModal: z.boolean().default(false),

  /** Type of modal to show */
  modalType: ModalTypeSchema.optional(),

  /** Target Dunbar layer for layer-specific volitions */
  targetLayer: z.number().min(0).max(5).optional(),

  /** Contact filter for targeted volitions */
  contactFilter: ContactFilterSchema.optional(),

  // ---------------------------------------------------------------------------
  // Time Investment
  // ---------------------------------------------------------------------------

  /** Estimated weekly time commitment in minutes */
  estimatedMinutesPerWeek: z.number().min(0),

  // ---------------------------------------------------------------------------
  // Metadata
  // ---------------------------------------------------------------------------

  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Volition = z.infer<typeof VolitionSchema>;

// =============================================================================
// GAMIFICATION - Badges
// =============================================================================

/**
 * NurtureBadge schema - achievements earned through volition completion
 *
 * Badges provide recognition for relationship cultivation milestones
 * and can unlock additional features.
 */
export const NurtureBadgeSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** NurtureBadge name */
  name: z.string().min(1).max(50),

  /** Description of what this badge represents */
  description: z.string().max(200),

  /** Icon representation (stored but not rendered in UI per project conventions) */
  iconEmoji: z.string().max(4).optional(),

  // ---------------------------------------------------------------------------
  // Classification
  // ---------------------------------------------------------------------------

  /** NurtureBadge category */
  category: BadgeCategorySchema,

  /** How the badge is earned */
  requirementType: RequirementTypeSchema,

  /** Target count/streak for COUNT/STREAK requirement types */
  requirementTarget: z.number().min(1).optional(),

  /** Volition that awards this badge (if applicable) */
  volitionId: z.string().optional(),

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** Whether badge has been earned */
  isUnlocked: z.boolean().default(false),

  /** ISO datetime when badge was unlocked */
  unlockedAt: z.string().optional(),

  /** Current progress toward unlocking (0-100 or raw count) */
  progress: z.number().min(0).default(0),

  // ---------------------------------------------------------------------------
  // Rewards
  // ---------------------------------------------------------------------------

  /** Feature IDs this badge unlocks */
  unlocks: z.array(z.string()).optional(),
});
export type NurtureBadge = z.infer<typeof NurtureBadgeSchema>;

// =============================================================================
// SETTINGS & USER PREFERENCES
// =============================================================================

/**
 * Family names schema - for smart contact matching during import
 */
export const FamilyNamesSchema = z.object({
  /** User's birth last name */
  birthLastName: z.string().max(100).optional(),

  /** User's current last name (if different) */
  currentLastName: z.string().max(100).optional(),

  /** Spouse's last name */
  spouseLastName: z.string().max(100).optional(),

  /** Other family surnames to match */
  otherFamilyNames: z.array(z.string().max(100)).max(10).optional(),
});
export type FamilyNames = z.infer<typeof FamilyNamesSchema>;

/**
 * Data sharing consent schema
 */
export const DataSharingConsentSchema = z.object({
  /** Whether user has consented to data sharing */
  hasConsented: z.boolean().default(false),

  /** ISO datetime when consent was given */
  consentedAt: z.string().optional(),

  /** Level of data sharing */
  level: DataSharingLevelSchema.default('NONE'),

  /** ISO datetime when consent was last updated */
  lastUpdated: z.string().optional(),
});
export type DataSharingConsent = z.infer<typeof DataSharingConsentSchema>;

/**
 * User settings schema - preferences and configuration
 */
export const UserSettingsSchema = z.object({
  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------

  /** Enable push notifications */
  notificationsEnabled: z.boolean().default(true),

  /** Enable check-in reminder notifications */
  checkInReminders: z.boolean().default(true),

  /** Preferred day for weekly review */
  weeklyReviewDay: WeekDaySchema.default('sunday'),

  /** Preferred time for reminders (HH:MM format) */
  reminderTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .default('09:00'),

  /** Quiet hours start (HH:MM format) */
  quietHoursStart: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),

  /** Quiet hours end (HH:MM format) */
  quietHoursEnd: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),

  // ---------------------------------------------------------------------------
  // Display
  // ---------------------------------------------------------------------------

  /** Dark mode preference */
  darkMode: z.boolean().default(true),

  /** Contacts per page in list views */
  contactsPerPage: z.number().min(10).max(100).default(25),

  /** Show interaction quality ratings */
  showQualityRatings: z.boolean().default(true),

  // ---------------------------------------------------------------------------
  // Privacy
  // ---------------------------------------------------------------------------

  /** Privacy level for analytics */
  privacyLevel: PrivacyLevelSchema.default('full'),

  /** Data sharing consent */
  dataSharing: DataSharingConsentSchema.optional(),

  // ---------------------------------------------------------------------------
  // Family Names
  // ---------------------------------------------------------------------------

  /** Family names for contact matching */
  familyNames: FamilyNamesSchema.optional(),

  // ---------------------------------------------------------------------------
  // Onboarding
  // ---------------------------------------------------------------------------

  /** Whether user has completed initial onboarding */
  hasCompletedOnboarding: z.boolean().default(false),

  /** Whether one-time contact analysis is complete */
  hasCompletedContactAnalysis: z.boolean().default(false),
});
export type UserSettings = z.infer<typeof UserSettingsSchema>;

// =============================================================================
// DASHBOARD SUMMARY
// =============================================================================

/**
 * Dashboard summary schema - pre-computed metrics for fast dashboard loading
 *
 * Updated when contacts are added/removed/modified to avoid full recalculation.
 */
export const DashboardSummarySchema = z.object({
  /** Total number of contacts */
  totalContacts: z.number().min(0),

  /** Count of contacts in each layer */
  layer0Count: z.number().min(0), // Loved Ones
  layer1Count: z.number().min(0), // Inner Circle
  layer2Count: z.number().min(0), // Clan
  layer3Count: z.number().min(0), // Tribe
  layer4Count: z.number().min(0), // Acquaintances
  layer5Count: z.number().min(0), // Social Nebula
  hiddenCount: z.number().min(0), // Graveyard

  /** Contacts needing quick sort */
  unsortedCount: z.number().min(0),

  /** Contacts with pending check-ins (overdue) */
  overdueCheckInCount: z.number().min(0).optional(),

  /** Layers that are over capacity */
  violatedLayers: z.array(z.number().min(0).max(5)).optional(),

  /** Total interactions logged in last 30 days */
  recentInteractionCount: z.number().min(0).optional(),

  /** Average interaction quality in last 30 days */
  averageRecentQuality: z.number().min(1).max(5).optional(),

  /** ISO datetime when summary was last computed */
  lastUpdated: z.string(),
});
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;

// =============================================================================
// IMPORT SOURCE
// =============================================================================

/**
 * Import source schema - tracks where contacts came from
 *
 * Used for deduplication and providing import history.
 */
export const ImportSourceSchema = z.object({
  /** Unique identifier */
  id: z.string(),

  /** Type of import source */
  type: ImportSourceTypeSchema,

  /** Filename if imported from file */
  filename: z.string().max(255).optional(),

  /** ISO datetime when import occurred */
  importedAt: z.string(),

  /** Number of contacts imported */
  contactCount: z.number().min(0),

  /** Number of duplicates skipped */
  duplicatesSkipped: z.number().min(0).default(0),

  /** Number of contacts that failed to import */
  failedCount: z.number().min(0).default(0),

  /** Notes about the import */
  notes: z.string().max(500).optional(),
});
export type ImportSource = z.infer<typeof ImportSourceSchema>;

// =============================================================================
// STORAGE SHAPE
// =============================================================================

/**
 * Nurture storage schema - root shape for localStorage persistence
 *
 * All Nurture data is stored in this structure at the `nurture_storage` key.
 */
export const NurtureStorageSchema = z.object({
  // ---------------------------------------------------------------------------
  // Core Data
  // ---------------------------------------------------------------------------

  /** All contacts */
  contacts: z.array(ContactSchema),

  /** All logged interactions */
  interactions: z.array(InteractionSchema),

  // ---------------------------------------------------------------------------
  // Ranking System
  // ---------------------------------------------------------------------------

  /** Active and completed ranking sessions */
  rankingSessions: z.array(RankingSessionSchema),

  /** All pairwise comparisons from ranking */
  comparisons: z.array(ComparisonSchema),

  // ---------------------------------------------------------------------------
  // Gamification
  // ---------------------------------------------------------------------------

  /** User's active and completed volitions */
  volitions: z.array(VolitionSchema),

  /** User's earned badges */
  badges: z.array(NurtureBadgeSchema),

  // ---------------------------------------------------------------------------
  // Web-Specific
  // ---------------------------------------------------------------------------

  /** Recurring interaction patterns */
  recurringPatterns: z.array(RecurringPatternSchema),

  /** Import source history */
  importSources: z.array(ImportSourceSchema),

  // ---------------------------------------------------------------------------
  // Settings & Dashboard
  // ---------------------------------------------------------------------------

  /** User settings and preferences */
  userSettings: UserSettingsSchema.optional(),

  /** Cached dashboard metrics */
  dashboardSummary: DashboardSummarySchema.optional(),

  // ---------------------------------------------------------------------------
  // Metadata
  // ---------------------------------------------------------------------------

  /** ISO datetime of last storage update */
  lastUpdated: z.string(),

  /** Schema version for migrations */
  version: z.number().default(1),
});
export type NurtureStorage = z.infer<typeof NurtureStorageSchema>;

// =============================================================================
// INPUT TYPES (for creating/updating)
// =============================================================================

// ---------------------------------------------------------------------------
// Contact Inputs
// ---------------------------------------------------------------------------

/** Input for creating a new contact */
export type CreateContactInput = Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>;

/** Input for updating an existing contact */
export type UpdateContactInput = Partial<Omit<Contact, 'id' | 'createdAt'>>;

// ---------------------------------------------------------------------------
// Interaction Inputs
// ---------------------------------------------------------------------------

/** Input for creating a new interaction */
export type CreateInteractionInput = Omit<Interaction, 'id' | 'createdAt' | 'source'>;

// ---------------------------------------------------------------------------
// Recurring Pattern Inputs
// ---------------------------------------------------------------------------

/** Input for creating a new recurring pattern */
export type CreateRecurringPatternInput = Omit<
  RecurringPattern,
  'id' | 'createdAt' | 'updatedAt' | 'lastTriggered' | 'nextOccurrence'
>;

/** Input for updating a recurring pattern */
export type UpdateRecurringPatternInput = Partial<Omit<RecurringPattern, 'id' | 'createdAt'>>;

// ---------------------------------------------------------------------------
// Ranking Inputs
// ---------------------------------------------------------------------------

/** Input for creating a new ranking session */
export type CreateRankingSessionInput = Omit<
  RankingSession,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'completedAt'
  | 'totalDurationMs'
  | 'finalRanking'
  | 'contactsStaying'
  | 'contactsMovingDown'
>;

/** Input for recording a comparison */
export type CreateComparisonInput = Omit<Comparison, 'id' | 'timestamp'>;

// ---------------------------------------------------------------------------
// Volition Inputs
// ---------------------------------------------------------------------------

/** Input for creating a new volition */
export type CreateVolitionInput = Omit<
  Volition,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'startedAt'
  | 'completedAt'
  | 'pausedAt'
  | 'currentProgress'
  | 'streakCount'
  | 'longestStreak'
  | 'lastCompletedDate'
>;

/** Input for updating volition progress */
export type UpdateVolitionProgressInput = Pick<
  Volition,
  'currentProgress' | 'streakCount' | 'longestStreak' | 'lastCompletedDate'
>;

// ---------------------------------------------------------------------------
// NurtureBadge Inputs
// ---------------------------------------------------------------------------

/** Input for creating a badge definition */
export type CreateBadgeInput = Omit<NurtureBadge, 'isUnlocked' | 'unlockedAt' | 'progress'>;

/** Input for unlocking a badge */
export type UnlockBadgeInput = {
  badgeId: string;
  unlockedAt: string;
};

// ---------------------------------------------------------------------------
// Settings Inputs
// ---------------------------------------------------------------------------

/** Input for updating user settings */
export type UpdateUserSettingsInput = Partial<UserSettings>;

// ---------------------------------------------------------------------------
// Import Inputs
// ---------------------------------------------------------------------------

/** Input for recording an import */
export type CreateImportSourceInput = Omit<ImportSource, 'id'>;

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create an empty NurtureStorage with default values
 */
export function createEmptyNurtureStorage(): NurtureStorage {
  return {
    contacts: [],
    interactions: [],
    rankingSessions: [],
    comparisons: [],
    volitions: [],
    badges: [],
    recurringPatterns: [],
    importSources: [],
    userSettings: undefined,
    dashboardSummary: undefined,
    lastUpdated: new Date().toISOString(),
    version: 1,
  };
}

/**
 * Create a default DashboardSummary
 */
export function createEmptyDashboardSummary(): DashboardSummary {
  return {
    totalContacts: 0,
    layer0Count: 0,
    layer1Count: 0,
    layer2Count: 0,
    layer3Count: 0,
    layer4Count: 0,
    layer5Count: 0,
    hiddenCount: 0,
    unsortedCount: 0,
    overdueCheckInCount: 0,
    violatedLayers: [],
    recentInteractionCount: 0,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Create default UserSettings
 */
export function createDefaultUserSettings(): UserSettings {
  return {
    notificationsEnabled: true,
    checkInReminders: true,
    weeklyReviewDay: 'sunday',
    reminderTime: '09:00',
    darkMode: true,
    contactsPerPage: 25,
    showQualityRatings: true,
    privacyLevel: 'full',
    hasCompletedOnboarding: false,
    hasCompletedContactAnalysis: false,
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get contacts by Dunbar layer
 */
export function getContactsByLayer(contacts: Contact[], layer: number): Contact[] {
  return contacts.filter((c) => c.dunbarLayer === layer);
}

/**
 * Count contacts per layer
 */
export function countContactsByLayer(contacts: Contact[]): Record<number, number> {
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const contact of contacts) {
    const layer = contact.dunbarLayer ?? 6;
    counts[layer] = (counts[layer] || 0) + 1;
  }
  return counts;
}

/**
 * Find layers that are over capacity
 */
export function findViolatedLayers(contacts: Contact[]): number[] {
  const counts = countContactsByLayer(contacts);
  const violated: number[] = [];

  for (let layer = 0; layer <= 5; layer++) {
    const meta = DUNBAR_LAYERS[layer];
    if (counts[layer] > meta.maxCapacity) {
      violated.push(layer);
    }
  }

  return violated;
}

/**
 * Calculate days since last interaction with a contact
 */
export function daysSinceLastInteraction(contact: Contact): number | null {
  if (!contact.lastInteraction) return null;

  const lastDate = new Date(contact.lastInteraction);
  const now = new Date();
  const diffMs = now.getTime() - lastDate.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Check if a contact is overdue for check-in based on their layer
 */
export function isContactOverdue(contact: Contact): boolean {
  const layer = contact.dunbarLayer ?? 6;
  const meta = DUNBAR_LAYERS[layer];
  const daysSince = daysSinceLastInteraction(contact);

  if (daysSince === null) return true; // Never interacted
  return daysSince > meta.suggestedCheckInDays;
}

/**
 * Get the next comparison question for a ranking session
 */
export function getNextRankingQuestion(
  session: RankingSession
): (typeof RANKING_QUESTIONS)[number] {
  const index =
    (session.questionBankSeed + session.completedComparisons) % RANKING_QUESTIONS.length;
  return RANKING_QUESTIONS[index];
}
