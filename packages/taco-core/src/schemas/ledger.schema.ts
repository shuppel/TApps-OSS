/**
 * The Ledger - Zod Schemas
 *
 * Type definitions and validation schemas for Tempo's accountability system.
 * The Ledger tracks people, places, and things requiring consistent follow-up
 * with graph-based relationships and timestamped activity logs.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';

// =============================================================================
// ENTRY TYPES & STATUS
// =============================================================================

export const LedgerEntryTypeSchema = z.enum(['person', 'organization', 'event', 'place', 'thing']);
export type LedgerEntryType = z.infer<typeof LedgerEntryTypeSchema>;

export const LedgerEntryStatusSchema = z.enum(['active', 'on-hold', 'archived', 'completed']);
export type LedgerEntryStatus = z.infer<typeof LedgerEntryStatusSchema>;

// Entry type metadata for UI
export const LEDGER_ENTRY_TYPES: Record<
  LedgerEntryType,
  { label: string; icon: string; description: string }
> = {
  person: {
    label: 'Person',
    icon: 'User',
    description: 'Contacts, stakeholders, connections',
  },
  organization: {
    label: 'Organization',
    icon: 'Buildings',
    description: 'Companies, teams, groups',
  },
  event: {
    label: 'Event',
    icon: 'CalendarBlank',
    description: 'Meetings, appointments, occasions',
  },
  place: {
    label: 'Place',
    icon: 'MapPin',
    description: 'Locations, venues, spaces',
  },
  thing: {
    label: 'Thing',
    icon: 'Cube',
    description: 'Projects, assets, items',
  },
};

// Status metadata for UI
export const LEDGER_STATUS_CONFIG: Record<
  LedgerEntryStatus,
  { label: string; color: string; bgColor: string }
> = {
  active: {
    label: 'Active',
    color: '#10B981',
    bgColor: 'rgba(16, 185, 129, 0.15)',
  },
  'on-hold': {
    label: 'On Hold',
    color: '#F59E0B',
    bgColor: 'rgba(245, 158, 11, 0.15)',
  },
  archived: {
    label: 'Archived',
    color: '#6B7280',
    bgColor: 'rgba(107, 114, 128, 0.15)',
  },
  completed: {
    label: 'Completed',
    color: '#3B82F6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
  },
};

// =============================================================================
// EXTERNAL LINKS
// =============================================================================

/**
 * Detect link type from URL domain for icon display
 */
export const detectLinkTypeFromUrl = (url: string): string => {
  try {
    const hostname = new globalThis.URL(url).hostname.toLowerCase();
    if (hostname.includes('linkedin.com')) return 'linkedin';
    if (hostname.includes('twitter.com') || hostname.includes('x.com')) return 'twitter';
    if (hostname.includes('facebook.com')) return 'facebook';
    if (hostname.includes('github.com')) return 'github';
    if (hostname.includes('instagram.com')) return 'instagram';
    if (hostname.includes('youtube.com')) return 'youtube';
    if (
      hostname.includes('zoom.us') ||
      hostname.includes('meet.google.com') ||
      hostname.includes('teams.microsoft.com')
    )
      return 'video';
    if (hostname.includes('maps.google.com') || hostname.includes('maps.apple.com')) return 'maps';
    if (
      hostname.includes('docs.google.com') ||
      hostname.includes('notion.so') ||
      hostname.includes('confluence')
    )
      return 'document';
    if (hostname.includes('slack.com') || hostname.includes('discord.com')) return 'chat';
    if (url.startsWith('mailto:')) return 'email';
    if (url.startsWith('tel:')) return 'phone';
    return 'website';
  } catch {
    return 'website';
  }
};

/** Link type icons for UI */
export const LINK_TYPE_ICONS: Record<string, string> = {
  linkedin: 'LinkedinLogo',
  twitter: 'TwitterLogo',
  facebook: 'FacebookLogo',
  github: 'GithubLogo',
  instagram: 'InstagramLogo',
  youtube: 'YoutubeLogo',
  video: 'VideoCamera',
  maps: 'MapPin',
  document: 'FileText',
  chat: 'ChatCircle',
  email: 'Envelope',
  phone: 'Phone',
  website: 'Globe',
};

export const ExternalLinkSchema = z.object({
  id: z.string(),
  url: z.string().min(1),
  label: z.string().min(1).max(100), // Freeform, user-defined
});
export type ExternalLink = z.infer<typeof ExternalLinkSchema>;

// =============================================================================
// TYPE-SPECIFIC METADATA
// =============================================================================

/** Person-specific fields */
export const PersonMetaSchema = z
  .object({
    role: z.string().max(100).optional(),
    email: z.string().email().optional(),
    phone: z.string().max(30).optional(),
  })
  .optional();
export type PersonMeta = z.infer<typeof PersonMetaSchema>;

/** Organization-specific fields */
export const OrganizationMetaSchema = z
  .object({
    industry: z.string().max(100).optional(),
    headquarters: z.string().max(200).optional(),
    website: z.string().max(500).optional(), // Organization's main website URL (validated on save, not on load)
  })
  .optional();
export type OrganizationMeta = z.infer<typeof OrganizationMetaSchema>;

/** Event-specific fields */
export const EventMetaSchema = z
  .object({
    startDate: z.string().optional(), // ISO datetime
    endDate: z.string().optional(), // ISO datetime
    location: z.string().max(200).optional(), // Text or virtual link
    isVirtual: z.boolean().default(false),
    virtualLink: z.string().max(500).optional(), // Zoom/Meet/Teams link

    // NEW: Duration in minutes (for recurring events)
    durationMinutes: z.number().min(5).max(480).optional(),

    // NEW: Occurrence tracking for recurring events (cadences)
    occurrences: z
      .array(
        z.object({
          id: z.string(),
          date: z.string(), // ISO date of this occurrence
          status: z.enum(['attended', 'missed', 'rescheduled', 'cancelled', 'upcoming']),
          actualDurationMinutes: z.number().optional(),
          attendeeStatus: z
            .array(
              z.object({
                entryId: z.string(), // Linked person's Ledger ID
                attended: z.boolean(),
                punctuality: z.enum(['on-time', 'late', 'no-show']).optional(),
              })
            )
            .optional(),
          notes: z.string().max(2000).optional(),
          attachmentIds: z.array(z.string()).optional(),
          followUpTaskIds: z.array(z.string()).optional(),
          loggedAt: z.string().optional(), // When this was recorded
        })
      )
      .optional(),

    // NEW: Attachments for events (meeting materials)
    attachments: z
      .array(
        z.object({
          id: z.string(),
          name: z.string().max(255),
          size: z.number().max(5 * 1024 * 1024), // 5MB limit
          mimeType: z.string(),
          blobKey: z.string(), // Reference to blob storage (base64 in localStorage for v1)
          uploadedAt: z.string(),
        })
      )
      .max(20)
      .optional(),

    // NEW: Notification preferences for this event
    notificationConfig: z
      .object({
        enabled: z.boolean().default(true),
        tiers: z
          .array(
            z.object({
              minutesBefore: z.number(),
              enabled: z.boolean(),
            })
          )
          .default([
            { minutesBefore: 15, enabled: true },
            { minutesBefore: 5, enabled: true },
            { minutesBefore: 1, enabled: true },
          ]),
      })
      .optional(),
  })
  .optional();

export type EventMeta = z.infer<typeof EventMetaSchema>;

// Cadence-specific types (for convenience)
export type EventOccurrence = NonNullable<NonNullable<EventMeta>['occurrences']>[number];
export type EventAttachment = NonNullable<NonNullable<EventMeta>['attachments']>[number];
export type EventNotificationConfig = NonNullable<NonNullable<EventMeta>['notificationConfig']>;
export type AttendeeStatus = NonNullable<EventOccurrence['attendeeStatus']>[number];

// Occurrence status for UI
export const OCCURRENCE_STATUS_CONFIG: Record<
  EventOccurrence['status'],
  { label: string; color: string; bgColor: string }
> = {
  attended: { label: 'Attended', color: '#10B981', bgColor: 'rgba(16, 185, 129, 0.15)' },
  missed: { label: 'Missed', color: '#EF4444', bgColor: 'rgba(239, 68, 68, 0.15)' },
  rescheduled: { label: 'Rescheduled', color: '#F59E0B', bgColor: 'rgba(245, 158, 11, 0.15)' },
  cancelled: { label: 'Cancelled', color: '#6B7280', bgColor: 'rgba(107, 114, 128, 0.15)' },
  upcoming: { label: 'Upcoming', color: '#3B82F6', bgColor: 'rgba(59, 130, 246, 0.15)' },
};

// Punctuality status for UI
export const PUNCTUALITY_CONFIG: Record<
  NonNullable<AttendeeStatus['punctuality']>,
  { label: string; color: string }
> = {
  'on-time': { label: 'On Time', color: '#10B981' },
  late: { label: 'Late', color: '#F59E0B' },
  'no-show': { label: 'No Show', color: '#EF4444' },
};

// Default notification tiers
export const DEFAULT_NOTIFICATION_TIERS = [
  { minutesBefore: 15, enabled: true },
  { minutesBefore: 5, enabled: true },
  { minutesBefore: 1, enabled: true },
];

/** Place-specific fields */
export const PlaceMetaSchema = z
  .object({
    address: z.string().max(500).optional(),
    placeType: z.enum(['office', 'venue', 'home', 'remote', 'other']).optional(),
    isVirtual: z.boolean().default(false),
    virtualLink: z.string().max(500).optional(), // Virtual meeting link (validated on save, not on load)
  })
  .optional();
export type PlaceMeta = z.infer<typeof PlaceMetaSchema>;

/** Thing-specific fields */
export const ThingMetaSchema = z
  .object({
    category: z
      .enum(['asset', 'concept', 'action', 'tool', 'artifact', 'document', 'other'])
      .optional(),
  })
  .optional();
export type ThingMeta = z.infer<typeof ThingMetaSchema>;

// =============================================================================
// RECURRENCE CONFIGURATION
// =============================================================================

export const RecurrenceFrequencySchema = z.enum([
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'custom',
]);
export type RecurrenceFrequency = z.infer<typeof RecurrenceFrequencySchema>;

export const RecurrenceSchema = z.object({
  frequency: RecurrenceFrequencySchema,
  /** Interval multiplier (e.g., every 2 weeks) */
  interval: z.number().min(1).optional(),
  /** Days of week for weekly recurrence (0=Sunday, 6=Saturday). Array to support multiple days (e.g., M/W/F) */
  daysOfWeek: z.array(z.number().min(0).max(6)).min(1).max(7).optional(),
  /** Day of month for monthly recurrence (1-31) */
  dayOfMonth: z.number().min(1).max(31).optional(),
  /** Time of day for timed events (HH:MM format) */
  time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
});
export type Recurrence = z.infer<typeof RecurrenceSchema>;

// =============================================================================
// CHECK-IN CRITERIA
// =============================================================================

export const CriterionTypeSchema = z.enum([
  'yes-no',
  'yes-no-partial',
  'scale-1-5',
  'options',
  'text',
]);
export type CriterionType = z.infer<typeof CriterionTypeSchema>;

export const CheckInCriterionSchema = z.object({
  id: z.string(),
  question: z.string().min(1),
  type: CriterionTypeSchema,
  /** Options for 'options' type criterion */
  options: z.array(z.string()).optional(),
  required: z.boolean(),
});
export type CheckInCriterion = z.infer<typeof CheckInCriterionSchema>;

// Default templates per entry type - streamlined for quick check-ins
// Only 2 required fields: "Did it happen?" and "Timing"
export const DEFAULT_CHECKIN_TEMPLATES: Record<LedgerEntryType, CheckInCriterion[]> = {
  person: [
    { id: 'happened', question: 'Did you connect?', type: 'yes-no', required: true },
    {
      id: 'timing',
      question: 'Timing',
      type: 'options',
      options: ['Early', 'On time', 'Late'],
      required: true,
    },
    {
      id: 'method',
      question: 'How?',
      type: 'options',
      options: ['In-person', 'Call', 'Video', 'Message', 'Email'],
      required: false,
    },
    {
      id: 'sentiment',
      question: 'How did it go?',
      type: 'options',
      options: ['Great', 'Good', 'Neutral', 'Difficult'],
      required: false,
    },
    { id: 'takeaways', question: 'Key takeaways', type: 'text', required: false },
  ],
  organization: [
    { id: 'happened', question: 'Did this happen?', type: 'yes-no', required: true },
    {
      id: 'timing',
      question: 'Timing',
      type: 'options',
      options: ['Early', 'On time', 'Late'],
      required: true,
    },
    {
      id: 'engagement',
      question: 'Engagement level',
      type: 'options',
      options: ['Active', 'Moderate', 'Low', 'Dormant'],
      required: false,
    },
    { id: 'takeaways', question: 'Key takeaways', type: 'text', required: false },
  ],
  event: [
    { id: 'happened', question: 'Did this happen?', type: 'yes-no', required: true },
    {
      id: 'timing',
      question: 'Timing',
      type: 'options',
      options: ['Early', 'On time', 'Late'],
      required: true,
    },
    {
      id: 'outcome',
      question: 'How did it go?',
      type: 'options',
      options: ['Productive', 'Mixed', 'Unproductive'],
      required: false,
    },
    { id: 'takeaways', question: 'Key takeaways', type: 'text', required: false },
  ],
  place: [
    { id: 'happened', question: 'Did this happen?', type: 'yes-no', required: true },
    {
      id: 'timing',
      question: 'Timing',
      type: 'options',
      options: ['Early', 'On time', 'Late'],
      required: true,
    },
    { id: 'effectiveness', question: 'Effectiveness', type: 'scale-1-5', required: false },
    { id: 'takeaways', question: 'Key takeaways', type: 'text', required: false },
  ],
  thing: [
    { id: 'happened', question: 'Progress made?', type: 'yes-no', required: true },
    {
      id: 'timing',
      question: 'Timing',
      type: 'options',
      options: ['Ahead', 'On track', 'Behind'],
      required: true,
    },
    { id: 'blockers', question: 'Any blockers?', type: 'yes-no', required: false },
    { id: 'takeaways', question: 'Key takeaways', type: 'text', required: false },
  ],
};

// =============================================================================
// LEDGER ENTRY (The Card/Node)
// =============================================================================

export const LedgerEntrySchema = z.object({
  id: z.string(),
  type: LedgerEntryTypeSchema,
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  status: LedgerEntryStatusSchema,

  // External links (URLs with user-defined labels)
  links: z.array(ExternalLinkSchema).max(50).optional(),

  // Type-specific metadata
  personMeta: PersonMetaSchema,
  organizationMeta: OrganizationMetaSchema,
  eventMeta: EventMetaSchema,
  placeMeta: PlaceMetaSchema,
  thingMeta: ThingMetaSchema,

  // Recurrence & Follow-up (added later via "Schedule Check-in" action)
  recurrence: RecurrenceSchema.optional(),
  nextCheckIn: z.string().optional(),
  lastCheckIn: z.string().optional(),
  checkInTemplate: z.array(CheckInCriterionSchema).optional(),
  /** If true, don't show "no follow-up" reminders (e.g., for people you work with daily) */
  followUpDisabled: z.boolean().optional(),

  // Metadata
  tags: z.array(z.string().max(50)).max(20).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),

  // Favorites & Usage Tracking
  /** Whether this entry is marked as a favorite by the user */
  isFavorite: z.boolean().default(false),
  /** Number of times user has viewed this entry's detail page */
  accessCount: z.number().default(0),
  /** ISO datetime of last time user accessed this entry's detail page */
  lastAccessedAt: z.string().optional(),
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

// =============================================================================
// RELATIONSHIPS (Graph Edges)
// =============================================================================

export const LedgerRelationSchema = z.object({
  id: z.string(),
  /** Source entry ID */
  sourceId: z.string(),
  /** Target entry ID */
  targetId: z.string(),

  /** Label from source perspective (e.g., "attendee", "stakeholder") */
  sourceToTargetLabel: z.string().min(1).max(50),
  /** Label from target perspective (if different, for bidirectional) */
  targetToSourceLabel: z.string().max(50).optional(),

  /** Whether the relationship is bidirectional */
  bidirectional: z.boolean(),

  createdAt: z.string(),
});
export type LedgerRelation = z.infer<typeof LedgerRelationSchema>;

// =============================================================================
// RELATIONSHIP MATRIX - Type-pair constrained relationships
// =============================================================================

/** Definition for a single relationship type */
export interface RelationshipDefinition {
  label: string; // e.g., "manages"
  reverseLabel: string; // e.g., "reports-to"
  symmetric: boolean; // true if label === reverseLabel
  category: string; // Grouping: "professional", "personal", "role", etc.
}

/**
 * Relationship matrix indexed by [sourceType][targetType]
 * Defines all valid relationship types between entry type pairs
 */
export const RELATIONSHIP_MATRIX: Record<
  LedgerEntryType,
  Partial<Record<LedgerEntryType, RelationshipDefinition[]>>
> = {
  person: {
    person: [
      { label: 'manages', reverseLabel: 'reports-to', symmetric: false, category: 'professional' },
      { label: 'mentors', reverseLabel: 'mentored-by', symmetric: false, category: 'professional' },
      { label: 'colleague', reverseLabel: 'colleague', symmetric: true, category: 'professional' },
      {
        label: 'collaborates-with',
        reverseLabel: 'collaborates-with',
        symmetric: true,
        category: 'professional',
      },
      {
        label: 'referred',
        reverseLabel: 'referred-by',
        symmetric: false,
        category: 'professional',
      },
      { label: 'friend', reverseLabel: 'friend', symmetric: true, category: 'personal' },
      { label: 'spouse', reverseLabel: 'spouse', symmetric: true, category: 'personal' },
      { label: 'family', reverseLabel: 'family', symmetric: true, category: 'personal' },
    ],
    organization: [
      { label: 'works-at', reverseLabel: 'employs', symmetric: false, category: 'employment' },
      { label: 'founded', reverseLabel: 'founded-by', symmetric: false, category: 'founder' },
      { label: 'advises', reverseLabel: 'advised-by', symmetric: false, category: 'advisor' },
      { label: 'invested-in', reverseLabel: 'investor', symmetric: false, category: 'investor' },
      {
        label: 'board-member',
        reverseLabel: 'has-board-member',
        symmetric: false,
        category: 'governance',
      },
      {
        label: 'customer-of',
        reverseLabel: 'has-customer',
        symmetric: false,
        category: 'business',
      },
      { label: 'vendor-of', reverseLabel: 'has-vendor', symmetric: false, category: 'business' },
    ],
    event: [
      { label: 'organizes', reverseLabel: 'organized-by', symmetric: false, category: 'role' },
      { label: 'attends', reverseLabel: 'attended-by', symmetric: false, category: 'role' },
      { label: 'speaks-at', reverseLabel: 'features-speaker', symmetric: false, category: 'role' },
      { label: 'hosts', reverseLabel: 'hosted-by', symmetric: false, category: 'role' },
      { label: 'sponsors', reverseLabel: 'sponsored-by', symmetric: false, category: 'role' },
    ],
    place: [
      { label: 'works-at', reverseLabel: 'workplace-of', symmetric: false, category: 'location' },
      { label: 'lives-at', reverseLabel: 'home-of', symmetric: false, category: 'location' },
      { label: 'frequents', reverseLabel: 'frequented-by', symmetric: false, category: 'location' },
      { label: 'owns', reverseLabel: 'owned-by', symmetric: false, category: 'ownership' },
    ],
    thing: [
      { label: 'owns', reverseLabel: 'owned-by', symmetric: false, category: 'ownership' },
      {
        label: 'manages',
        reverseLabel: 'managed-by',
        symmetric: false,
        category: 'responsibility',
      },
      { label: 'created', reverseLabel: 'created-by', symmetric: false, category: 'authorship' },
      { label: 'uses', reverseLabel: 'used-by', symmetric: false, category: 'usage' },
      {
        label: 'stakeholder-of',
        reverseLabel: 'has-stakeholder',
        symmetric: false,
        category: 'interest',
      },
    ],
  },
  organization: {
    person: [
      { label: 'employs', reverseLabel: 'works-at', symmetric: false, category: 'employment' },
      { label: 'founded-by', reverseLabel: 'founded', symmetric: false, category: 'founder' },
      { label: 'advised-by', reverseLabel: 'advises', symmetric: false, category: 'advisor' },
    ],
    organization: [
      {
        label: 'subsidiary-of',
        reverseLabel: 'parent-of',
        symmetric: false,
        category: 'structure',
      },
      { label: 'partner', reverseLabel: 'partner', symmetric: true, category: 'partnership' },
      { label: 'competitor', reverseLabel: 'competitor', symmetric: true, category: 'market' },
      { label: 'acquired', reverseLabel: 'acquired-by', symmetric: false, category: 'acquisition' },
      {
        label: 'invested-in',
        reverseLabel: 'investor-of',
        symmetric: false,
        category: 'investment',
      },
      { label: 'client-of', reverseLabel: 'vendor-of', symmetric: false, category: 'business' },
    ],
    event: [
      { label: 'hosts', reverseLabel: 'hosted-by', symmetric: false, category: 'role' },
      { label: 'sponsors', reverseLabel: 'sponsored-by', symmetric: false, category: 'role' },
      {
        label: 'attends',
        reverseLabel: 'attended-by',
        symmetric: false,
        category: 'participation',
      },
    ],
    place: [
      {
        label: 'headquartered-at',
        reverseLabel: 'headquarters-of',
        symmetric: false,
        category: 'location',
      },
      { label: 'office-at', reverseLabel: 'office-of', symmetric: false, category: 'location' },
      {
        label: 'operates-at',
        reverseLabel: 'operated-by',
        symmetric: false,
        category: 'operations',
      },
    ],
    thing: [
      { label: 'owns', reverseLabel: 'owned-by', symmetric: false, category: 'ownership' },
      { label: 'produces', reverseLabel: 'produced-by', symmetric: false, category: 'production' },
      { label: 'uses', reverseLabel: 'used-by', symmetric: false, category: 'usage' },
    ],
  },
  event: {
    person: [
      { label: 'organized-by', reverseLabel: 'organizes', symmetric: false, category: 'role' },
      { label: 'attended-by', reverseLabel: 'attends', symmetric: false, category: 'role' },
      { label: 'features-speaker', reverseLabel: 'speaks-at', symmetric: false, category: 'role' },
    ],
    organization: [
      { label: 'hosted-by', reverseLabel: 'hosts', symmetric: false, category: 'role' },
      { label: 'sponsored-by', reverseLabel: 'sponsors', symmetric: false, category: 'role' },
    ],
    event: [
      { label: 'related-to', reverseLabel: 'related-to', symmetric: true, category: 'general' },
      {
        label: 'follow-up-to',
        reverseLabel: 'followed-by',
        symmetric: false,
        category: 'sequence',
      },
    ],
    place: [{ label: 'held-at', reverseLabel: 'hosts-event', symmetric: false, category: 'venue' }],
    thing: [
      { label: 'about', reverseLabel: 'subject-of', symmetric: false, category: 'topic' },
      { label: 'produces', reverseLabel: 'produced-at', symmetric: false, category: 'output' },
    ],
  },
  place: {
    person: [
      { label: 'workplace-of', reverseLabel: 'works-at', symmetric: false, category: 'location' },
      { label: 'home-of', reverseLabel: 'lives-at', symmetric: false, category: 'location' },
    ],
    organization: [
      {
        label: 'headquarters-of',
        reverseLabel: 'headquartered-at',
        symmetric: false,
        category: 'location',
      },
      { label: 'office-of', reverseLabel: 'office-at', symmetric: false, category: 'location' },
    ],
    event: [{ label: 'hosts-event', reverseLabel: 'held-at', symmetric: false, category: 'venue' }],
    place: [
      { label: 'near', reverseLabel: 'near', symmetric: true, category: 'proximity' },
      { label: 'part-of', reverseLabel: 'contains', symmetric: false, category: 'hierarchy' },
    ],
    thing: [
      { label: 'contains', reverseLabel: 'located-at', symmetric: false, category: 'location' },
    ],
  },
  thing: {
    person: [
      { label: 'owned-by', reverseLabel: 'owns', symmetric: false, category: 'ownership' },
      {
        label: 'managed-by',
        reverseLabel: 'manages',
        symmetric: false,
        category: 'responsibility',
      },
      { label: 'created-by', reverseLabel: 'created', symmetric: false, category: 'authorship' },
    ],
    organization: [
      { label: 'owned-by', reverseLabel: 'owns', symmetric: false, category: 'ownership' },
      { label: 'produced-by', reverseLabel: 'produces', symmetric: false, category: 'production' },
    ],
    event: [{ label: 'subject-of', reverseLabel: 'about', symmetric: false, category: 'topic' }],
    place: [
      { label: 'located-at', reverseLabel: 'contains', symmetric: false, category: 'location' },
    ],
    thing: [
      {
        label: 'depends-on',
        reverseLabel: 'dependency-of',
        symmetric: false,
        category: 'technical',
      },
      { label: 'blocks', reverseLabel: 'blocked-by', symmetric: false, category: 'technical' },
      { label: 'related-to', reverseLabel: 'related-to', symmetric: true, category: 'general' },
      {
        label: 'component-of',
        reverseLabel: 'has-component',
        symmetric: false,
        category: 'structure',
      },
    ],
  },
};

/**
 * Get available relationships for a source->target type pair
 */
export function getRelationshipsForTypePair(
  sourceType: LedgerEntryType,
  targetType: LedgerEntryType
): RelationshipDefinition[] {
  return (
    RELATIONSHIP_MATRIX[sourceType]?.[targetType] ?? [
      // Fallback if no specific relationships defined
      { label: 'related-to', reverseLabel: 'related-to', symmetric: true, category: 'general' },
    ]
  );
}

/**
 * Get relationship definition by label for a type pair
 */
export function getRelationshipByLabel(
  sourceType: LedgerEntryType,
  targetType: LedgerEntryType,
  label: string
): RelationshipDefinition | undefined {
  const relationships = getRelationshipsForTypePair(sourceType, targetType);
  return relationships.find((r) => r.label === label);
}

/**
 * Group relationships by category for UI display
 */
export function groupRelationshipsByCategory(
  relationships: RelationshipDefinition[]
): Record<string, RelationshipDefinition[]> {
  return relationships.reduce(
    (acc, rel) => {
      if (!acc[rel.category]) {
        acc[rel.category] = [];
      }
      acc[rel.category].push(rel);
      return acc;
    },
    {} as Record<string, RelationshipDefinition[]>
  );
}

// =============================================================================
// CHECK-IN LOG
// =============================================================================

export const CheckInOccurredSchema = z.enum(['yes', 'skipped', 'moved']);
export type CheckInOccurred = z.infer<typeof CheckInOccurredSchema>;

export const CheckInLogSchema = z.object({
  id: z.string(),
  entryId: z.string(),
  /** When the check-in was scheduled for (ISO date string) */
  scheduledFor: z.string(),
  /** When the user actually logged it (ISO datetime string) */
  loggedAt: z.string(),

  /** Whether the event/interaction occurred */
  occurred: CheckInOccurredSchema,
  /** If moved, the new date (ISO date string) */
  movedTo: z.string().optional(),

  /** Dynamic responses to template criteria (keyed by criterion ID) */
  responses: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),

  /** Optional notes from the check-in */
  notes: z.string().max(5000).optional(),
  /** Task IDs created from this check-in */
  createdTaskIds: z.array(z.string()).optional(),
});
export type CheckInLog = z.infer<typeof CheckInLogSchema>;

// =============================================================================
// TIMELINE EVENTS
// =============================================================================

export const TimelineEventTypeSchema = z.enum([
  'created',
  'updated',
  'status_change',
  'check_in',
  'comment_added',
  'comment_reply',
  'link_added',
  'link_removed',
  'task_linked',
  'task_completed',
  'mentioned', // When this entry is @-mentioned in another entry's comment
]);
export type TimelineEventType = z.infer<typeof TimelineEventTypeSchema>;

export const TimelineEventSchema = z.object({
  id: z.string(),
  entryId: z.string(),
  type: TimelineEventTypeSchema,

  /** Contextual data for the event */
  data: z.object({
    checkInId: z.string().optional(),
    commentId: z.string().optional(),
    relationId: z.string().optional(),
    taskId: z.string().optional(),
    previousStatus: LedgerEntryStatusSchema.optional(),
    newStatus: LedgerEntryStatusSchema.optional(),
    linkedEntryId: z.string().optional(),
    linkedEntryName: z.string().optional(),
    summary: z.string().optional(),
  }),

  createdAt: z.string(),
});
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

// Timeline event icons and labels
export const TIMELINE_EVENT_CONFIG: Record<
  TimelineEventType,
  { icon: string; label: string; color: string }
> = {
  created: { icon: 'Plus', label: 'Created', color: '#5E6AD2' },
  updated: { icon: 'Pencil', label: 'Updated', color: '#707080' },
  status_change: { icon: 'ArrowsClockwise', label: 'Status Changed', color: '#F59E0B' },
  check_in: { icon: 'CheckCircle', label: 'Check-in Logged', color: '#10B981' },
  comment_added: { icon: 'ChatCircle', label: 'Comment Added', color: '#5E6AD2' },
  comment_reply: { icon: 'ChatCircle', label: 'Reply Added', color: '#5E6AD2' },
  link_added: { icon: 'Link', label: 'Linked', color: '#3B82F6' },
  link_removed: { icon: 'LinkBreak', label: 'Unlinked', color: '#6B7280' },
  task_linked: { icon: 'ListChecks', label: 'Task Linked', color: '#8B5CF6' },
  task_completed: { icon: 'CheckSquare', label: 'Task Completed', color: '#10B981' },
  mentioned: { icon: 'At', label: 'Mentioned', color: '#5E6AD2' },
};

// =============================================================================
// COMMENTS WITH @-MENTIONS
// =============================================================================

/** Represents an @-mention of another entry in a comment */
export const MentionSchema = z.object({
  entryId: z.string(), // Referenced entry ID
  entryName: z.string(), // Snapshot of entry name at mention time
  entryType: LedgerEntryTypeSchema, // Type of referenced entry
  startIndex: z.number(), // Position in comment text where @mention starts
  endIndex: z.number(), // Position where @mention ends
});
export type Mention = z.infer<typeof MentionSchema>;

/** Represents a #-mention of a tag in a comment */
export const TagMentionSchema = z.object({
  tagName: z.string(), // The tag being mentioned (without #)
  startIndex: z.number(), // Position in comment text where #mention starts
  endIndex: z.number(), // Position where #mention ends
});
export type TagMention = z.infer<typeof TagMentionSchema>;

export const LedgerCommentSchema = z.object({
  id: z.string(),
  /** Entry this comment belongs to */
  entryId: z.string(),
  /** Parent comment ID for replies (one level nesting) */
  parentId: z.string().optional(),
  /** Comment content (may contain @mentions in format @[EntryName](entryId) and #tags) */
  content: z.string().min(1).max(5000),
  /** Parsed @-mentions referencing other entries */
  mentions: z.array(MentionSchema).optional(),
  /** Parsed #-mentions referencing tags */
  tagMentions: z.array(TagMentionSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type LedgerComment = z.infer<typeof LedgerCommentSchema>;

/**
 * Parse @-mentions from comment text
 * Format: @[Entry Name](entry-id-here)
 * Returns array of Mention objects
 */
export function parseMentions(
  content: string,
  entries: Array<{ id: string; name: string; type: LedgerEntryType }>
): Mention[] {
  const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
  const mentions: Mention[] = [];
  let match;

  while ((match = mentionRegex.exec(content)) !== null) {
    const [fullMatch, _entryName, entryId] = match;
    const entry = entries.find((e) => e.id === entryId);

    if (entry) {
      mentions.push({
        entryId: entry.id,
        entryName: entry.name,
        entryType: entry.type,
        startIndex: match.index,
        endIndex: match.index + fullMatch.length,
      });
    }
  }

  return mentions;
}

/**
 * Format an entry reference as @-mention text
 */
export function formatMention(entryId: string, entryName: string): string {
  return `@[${entryName}](${entryId})`;
}

/**
 * Replace @-mention syntax with just the entry name for display
 */
export function renderMentionsAsText(content: string): string {
  return content.replace(/@\[([^\]]+)\]\([^)]+\)/g, '@$1');
}

/**
 * Parse #-mentions from comment text
 * Format: #tag-name (alphanumeric, hyphens, underscores)
 * Returns array of TagMention objects
 */
export function parseTagMentions(content: string): TagMention[] {
  // Match #tagname where tagname is alphanumeric with hyphens/underscores
  // Negative lookbehind ensures we don't match inside URLs or other contexts
  const tagRegex = /(?<![a-zA-Z0-9/])#([a-zA-Z][a-zA-Z0-9_-]*)/g;
  const mentions: TagMention[] = [];
  let match;

  while ((match = tagRegex.exec(content)) !== null) {
    const [fullMatch, tagName] = match;
    mentions.push({
      tagName,
      startIndex: match.index,
      endIndex: match.index + fullMatch.length,
    });
  }

  return mentions;
}

/**
 * Format a tag reference as #-mention text
 */
export function formatTagMention(tagName: string): string {
  return `#${tagName}`;
}

// =============================================================================
// TASK LINKS
// =============================================================================

export const LedgerTaskLinkSchema = z.object({
  id: z.string(),
  /** Queue task ID */
  taskId: z.string(),
  /** Ledger entry ID */
  entryId: z.string(),
  createdAt: z.string(),
  /** Check-in ID if task was created from a check-in */
  createdFromCheckIn: z.string().optional(),
});
export type LedgerTaskLink = z.infer<typeof LedgerTaskLinkSchema>;

// =============================================================================
// TAG METADATA (Enriched Tags)
// =============================================================================

/**
 * Tag types determine how the tag behaves and how its aggregator view displays:
 * - 'tag': Regular tag, no special behavior
 * - 'composition': Chunks/phases working toward a finite goal
 * - 'collection': Simple grouping, appears in Collections section
 */
export const TagTypeSchema = z.enum(['tag', 'composition', 'collection']);
export type TagType = z.infer<typeof TagTypeSchema>;

/** Status for composition-type tags (overall composition status) */
export const TagStatusSchema = z.enum(['active', 'completed', 'on-hold', 'archived']);
export type TagStatus = z.infer<typeof TagStatusSchema>;

/**
 * Stage type determines how the stage behaves in the pipeline:
 * - 'active': Regular workflow stages (To Do, In Progress, etc.)
 * - 'terminal': Successful completion stages (Done, Complete, Won)
 * - 'offramp': Exclusion/rejection lanes (Canceled, Rejected, Not Applicable)
 */
export const StageTypeSchema = z.enum(['active', 'terminal', 'offramp']);
export type StageType = z.infer<typeof StageTypeSchema>;

/**
 * Composition stage - a phase in the composition's workflow.
 * Users can create custom stages for each composition.
 */
export const CompositionStageSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(50),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  order: z.number(), // Display order (0, 1, 2, ...)
  /** Milestone/target date for this stage */
  targetDate: z.string().optional(),
  /** Stage type: active (workflow), terminal (done), or offramp (excluded). Defaults to 'active'. */
  stageType: StageTypeSchema.optional(),
  /** For offramps: whether this lane should be collapsed by default in the UI. Defaults to false. */
  defaultCollapsed: z.boolean().optional(),
});
export type CompositionStage = z.infer<typeof CompositionStageSchema>;

/** Default stages for new compositions */
export const DEFAULT_COMPOSITION_STAGES: Omit<CompositionStage, 'id'>[] = [
  { name: 'To Do', color: '#6B7280', order: 0, stageType: 'active', defaultCollapsed: false },
  { name: 'In Progress', color: '#3B82F6', order: 1, stageType: 'active', defaultCollapsed: false },
  { name: 'Done', color: '#10B981', order: 2, stageType: 'terminal', defaultCollapsed: false },
];

/**
 * Preset offramp lanes with suggested colors.
 * Users can add these to their projects for common exclusion scenarios.
 */
export const OFFRAMP_PRESETS: Omit<CompositionStage, 'id' | 'order'>[] = [
  { name: 'Rejected', color: '#EF4444', stageType: 'offramp', defaultCollapsed: true },
  { name: 'Canceled', color: '#EF4444', stageType: 'offramp', defaultCollapsed: true },
  { name: 'Declined', color: '#EF4444', stageType: 'offramp', defaultCollapsed: true },
  { name: 'Not Applicable', color: '#6B7280', stageType: 'offramp', defaultCollapsed: true },
  { name: 'On Hold', color: '#6B7280', stageType: 'offramp', defaultCollapsed: true },
  { name: 'Duplicate', color: '#6B7280', stageType: 'offramp', defaultCollapsed: true },
];

/**
 * Tag metadata - optional enrichment for any tag.
 * Tags without metadata are just plain strings.
 * Once enriched with type 'project' or 'collection', they become browsable.
 */
export const TagMetadataSchema = z.object({
  /** The tag name (e.g., "vc-search") - must match tag strings on entries */
  name: z.string().min(1).max(50),

  /** Short acronym/abbreviation for display when tag name is long (e.g., "Very Long Tag Name" -> "VLTN") */
  acronym: z.string().min(1).max(10).optional(),

  /** Tag type determines behavior and view */
  type: TagTypeSchema.default('tag'),

  /** Visual customization */
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  icon: z.string().max(30).optional(),

  /** Description shown in aggregator view */
  description: z.string().max(500).optional(),

  /** Goal/Definition of Done - what success looks like for this composition */
  goal: z.string().max(1000).optional(),

  /** Composition-specific: custom stages/columns for kanban view */
  stages: z.array(CompositionStageSchema).optional(),

  /** Composition-specific: overall composition status */
  status: TagStatusSchema.optional(),

  /** Composition-specific: timeline */
  startDate: z.string().optional(),
  endDate: z.string().optional(),

  /** Composition-specific: whether offramp accordion is expanded (overrides individual defaultCollapsed) */
  offrampExpanded: z.boolean().optional(),

  /** Hide from default views but keep data */
  isArchived: z.boolean().default(false),

  /** User pinned this tag for quick access on Ledger page */
  isPinned: z.boolean().default(false),

  /** When this tag was last used (entry tagged, mentioned in comment, etc.) */
  lastUsedAt: z.string().optional(),

  /** Number of entries currently using this tag */
  usageCount: z.number().default(0),

  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TagMetadata = z.infer<typeof TagMetadataSchema>;

/**
 * Entry position within a composition.
 * Tracks which stage an entry is in and its order within that stage.
 * Stored separately to keep entries flat.
 */
export const EntryCompositionPositionSchema = z.object({
  /** Entry ID */
  entryId: z.string(),
  /** Composition tag name */
  compositionTag: z.string(),
  /** Stage ID within the composition */
  stageId: z.string(),
  /** Order within the stage (for drag/drop sorting) */
  order: z.number(),
  /** When this position was last updated */
  updatedAt: z.string(),
});
export type EntryCompositionPosition = z.infer<typeof EntryCompositionPositionSchema>;

// =============================================================================
// COMPOSITION COLLABORATORS
// =============================================================================

/**
 * Collaborator role within a composition
 */
export const CollaboratorRoleSchema = z.enum([
  'owner', // Full access, can manage collaborators
  'editor', // Can edit entries, add comments
  'viewer', // Read-only access
]);
export type CollaboratorRole = z.infer<typeof CollaboratorRoleSchema>;

/**
 * Composition collaborator - links a user (by email) to a composition tag.
 * Enables multiplayer/sync access to composition data.
 */
export const CompositionCollaboratorSchema = z.object({
  id: z.string(),
  /** Composition tag name */
  compositionTag: z.string(),
  /** Collaborator's email address */
  email: z.string().email(),
  /** Display name (optional, for UI) */
  displayName: z.string().max(100).optional(),
  /** Role determining access level */
  role: CollaboratorRoleSchema,
  /** Invitation status */
  status: z.enum(['pending', 'accepted', 'declined']).default('pending'),
  /** Who invited this collaborator (email) */
  invitedBy: z.string().email().optional(),
  /** When invitation was sent */
  invitedAt: z.string(),
  /** When invitation was accepted/declined */
  respondedAt: z.string().optional(),
});
export type CompositionCollaborator = z.infer<typeof CompositionCollaboratorSchema>;

export const COLLABORATOR_ROLE_CONFIG: Record<
  CollaboratorRole,
  { label: string; color: string; description: string }
> = {
  owner: { label: 'Owner', color: '#8B5CF6', description: 'Full access, can manage collaborators' },
  editor: { label: 'Editor', color: '#3B82F6', description: 'Can edit entries and add comments' },
  viewer: { label: 'Viewer', color: '#6B7280', description: 'Read-only access' },
};

// =============================================================================
// COMPOSITION COMMENTS
// =============================================================================

/**
 * Comment on a composition/tag itself (not on a specific entry).
 * These comments appear in the composition dashboard and propagate
 * as "mentioned" events to all tagged entries' timelines.
 */
export const CompositionCommentSchema = z.object({
  id: z.string(),
  /** Composition tag name */
  compositionTag: z.string(),
  /** Comment content */
  content: z.string().min(1).max(5000),
  /** Author email */
  authorEmail: z.string().email().optional(),
  /** Author display name */
  authorName: z.string().max(100).optional(),
  /** @-mentions of entries within this comment */
  mentions: z.array(MentionSchema).optional(),
  /** #-mentions of tags within this comment */
  tagMentions: z.array(TagMentionSchema).optional(),
  /** Parent comment ID for replies */
  parentId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type CompositionComment = z.infer<typeof CompositionCommentSchema>;

// =============================================================================
// AGGREGATED ACTIVITY
// =============================================================================

/**
 * Unified activity item for composition dashboard.
 * Combines composition comments, entry comments, and timeline events.
 */
export const AggregatedActivitySchema = z.object({
  id: z.string(),
  type: z.enum([
    // Composition-level
    'composition_comment', // Comment on the composition itself
    'composition_created', // Composition was created
    'composition_updated', // Composition settings changed

    // Entry-level
    'entry_added', // Entry tagged with composition
    'entry_removed', // Entry untagged from composition
    'entry_comment', // Comment on a specific entry
    'entry_event', // Timeline event on an entry (check-in, status change, etc.)
    'stage_moved', // Entry moved between stages

    // Task-level
    'task_added', // Task created with composition tag
    'task_completed', // Task marked complete
    'task_discarded', // Task discarded

    // Collaboration
    'collaborator_added', // New collaborator joined
  ]),
  /** Composition tag this activity belongs to */
  compositionTag: z.string(),
  /** Entry ID if this activity is entry-specific */
  entryId: z.string().optional(),
  /** Entry name for display */
  entryName: z.string().optional(),
  /** The actual content/summary */
  content: z.string(),
  /** Who performed this action */
  actorEmail: z.string().optional(),
  actorName: z.string().optional(),
  /** Additional data */
  metadata: z.record(z.unknown()).optional(),
  /** Whether this is a major activity (always visible) vs minor (can be collapsed) */
  isMajor: z.boolean().default(false),
  createdAt: z.string(),
});
export type AggregatedActivity = z.infer<typeof AggregatedActivitySchema>;

/** Default colors for tag types */
export const TAG_TYPE_COLORS: Record<TagType, string> = {
  tag: '#6B7280', // Gray
  composition: '#8B5CF6', // Purple
  collection: '#3B82F6', // Blue
};

/** Icons for tag types */
export const TAG_TYPE_ICONS: Record<TagType, string> = {
  tag: 'Tag',
  composition: 'Stack',
  collection: 'Folder',
};

/** Display labels for tag types (user-facing) */
export const TAG_TYPE_LABELS: Record<TagType, string> = {
  tag: 'Tag',
  composition: 'Composition',
  collection: 'Collection',
};

/** Status colors for composition tags */
export const TAG_STATUS_CONFIG: Record<
  TagStatus,
  { color: string; bgColor: string; label: string }
> = {
  active: { color: '#10B981', bgColor: 'rgba(16, 185, 129, 0.15)', label: 'Active' },
  completed: { color: '#3B82F6', bgColor: 'rgba(59, 130, 246, 0.15)', label: 'Completed' },
  'on-hold': { color: '#F59E0B', bgColor: 'rgba(245, 158, 11, 0.15)', label: 'On Hold' },
  archived: { color: '#6B7280', bgColor: 'rgba(107, 114, 128, 0.15)', label: 'Archived' },
};

// =============================================================================
// TAG COMMENT REFERENCES (Reverse Index for Tag Mentions)
// =============================================================================

/**
 * Index entry linking a tag to comments that mention it.
 * Enables efficient lookup: "show me all comments that mention #tagname"
 */
export const TagCommentReferenceSchema = z.object({
  id: z.string(),
  /** The tag being referenced (without #) */
  tagName: z.string(),
  /** The comment ID that mentions this tag */
  commentId: z.string(),
  /** Type of comment: entry-level or composition-level */
  commentType: z.enum(['entry', 'composition']),
  /** Entry ID the comment belongs to (if entry comment) */
  sourceEntryId: z.string().optional(),
  /** Entry name for display (if entry comment) */
  sourceEntryName: z.string().optional(),
  /** Composition tag the comment belongs to (if composition comment) */
  sourceCompositionTag: z.string().optional(),
  /** Preview of the comment content for display */
  contentSnippet: z.string().max(200),
  /** When the reference was created */
  createdAt: z.string(),
});
export type TagCommentReference = z.infer<typeof TagCommentReferenceSchema>;

// =============================================================================
// STORAGE SHAPE
// =============================================================================

export const LedgerStorageSchema = z.object({
  entries: z.array(LedgerEntrySchema),
  relations: z.array(LedgerRelationSchema),
  checkIns: z.array(CheckInLogSchema),
  events: z.array(TimelineEventSchema),
  comments: z.array(LedgerCommentSchema),
  taskLinks: z.array(LedgerTaskLinkSchema),
  tagMetadata: z.array(TagMetadataSchema).optional(),
  entryCompositionPositions: z.array(EntryCompositionPositionSchema).optional(),
  compositionCollaborators: z.array(CompositionCollaboratorSchema).optional(),
  compositionComments: z.array(CompositionCommentSchema).optional(),
  /** Explicit activity logs for events that can't be derived (e.g., task events) */
  compositionActivities: z.array(AggregatedActivitySchema).optional(),
  /** Reverse index for tag mentions in comments */
  tagCommentReferences: z.array(TagCommentReferenceSchema).optional(),
  linkLabels: z.array(z.string()).optional(),
  lastUpdated: z.string(),
  version: z.number().default(8),
});
export type LedgerStorage = z.infer<typeof LedgerStorageSchema>;

// =============================================================================
// INPUT TYPES (for creating/updating)
// =============================================================================

export type CreateLedgerEntryInput = Omit<
  LedgerEntry,
  'id' | 'createdAt' | 'updatedAt' | 'isFavorite' | 'accessCount' | 'lastAccessedAt'
>;
export type UpdateLedgerEntryInput = Partial<Omit<LedgerEntry, 'id' | 'createdAt'>>;

export type CreateLedgerRelationInput = Omit<LedgerRelation, 'id' | 'createdAt'>;
export type CreateCheckInLogInput = Omit<CheckInLog, 'id' | 'loggedAt'>;
export type CreateLedgerCommentInput = Omit<LedgerComment, 'id' | 'createdAt' | 'updatedAt'>;

export type CreateTagMetadataInput = Omit<TagMetadata, 'createdAt' | 'updatedAt'>;
export type UpdateTagMetadataInput = Partial<Omit<TagMetadata, 'name' | 'createdAt'>>;

export type CreateCompositionStageInput = Omit<CompositionStage, 'id'>;
export type UpdateEntryPositionInput = Omit<EntryCompositionPosition, 'updatedAt'>;

export type AddCollaboratorInput = Omit<
  CompositionCollaborator,
  'id' | 'invitedAt' | 'respondedAt' | 'status'
>;
export type CreateCompositionCommentInput = Omit<
  CompositionComment,
  'id' | 'createdAt' | 'updatedAt'
>;
export type CreateTagCommentReferenceInput = Omit<TagCommentReference, 'id' | 'createdAt'>;

// =============================================================================
// BACKWARDS COMPATIBILITY ALIASES (deprecated - use Composition* instead)
// =============================================================================

/** @deprecated Use CompositionStage instead */
export type ProjectStage = CompositionStage;
/** @deprecated Use CompositionStageSchema instead */
export const ProjectStageSchema = CompositionStageSchema;
/** @deprecated Use DEFAULT_COMPOSITION_STAGES instead */
export const DEFAULT_PROJECT_STAGES = DEFAULT_COMPOSITION_STAGES;
/** @deprecated Use EntryCompositionPosition instead */
export type EntryProjectPosition = EntryCompositionPosition;
/** @deprecated Use EntryCompositionPositionSchema instead */
export const EntryProjectPositionSchema = EntryCompositionPositionSchema;
/** @deprecated Use CompositionCollaborator instead */
export type ProjectCollaborator = CompositionCollaborator;
/** @deprecated Use CompositionCollaboratorSchema instead */
export const ProjectCollaboratorSchema = CompositionCollaboratorSchema;
/** @deprecated Use CompositionComment instead */
export type ProjectComment = CompositionComment;
/** @deprecated Use CompositionCommentSchema instead */
export const ProjectCommentSchema = CompositionCommentSchema;
/** @deprecated Use CreateCompositionStageInput instead */
export type CreateProjectStageInput = CreateCompositionStageInput;
/** @deprecated Use CreateCompositionCommentInput instead */
export type CreateProjectCommentInput = CreateCompositionCommentInput;
