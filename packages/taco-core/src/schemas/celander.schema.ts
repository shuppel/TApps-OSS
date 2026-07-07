/**
 * Celander Schema Definitions
 *
 * Calendly (Business) + Partiful (Personal) + Skylight (Family)
 * Unified schema supporting three distinct calendar views.
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { z } from 'zod';

// ═══════════════════════════════════════════════════════════════════════════════
// BASE TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export const ViewTypeSchema = z.enum(['business', 'personal', 'family']);
export type ViewType = z.infer<typeof ViewTypeSchema>;

// ═══════════════════════════════════════════════════════════════════════════════
// TIME & AVAILABILITY (Enhanced for Business)
// ═══════════════════════════════════════════════════════════════════════════════

// Legacy simple slots (kept for Personal/Family)
export const TimeSlotSchema = z.object({
  dayOfWeek: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
  period: z.enum(['Morning', 'Afternoon', 'Evening']),
});

// Business: Precise time ranges
export const TimeRangeSchema = z.object({
  start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/), // HH:MM format
  end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
});

export const DayAvailabilitySchema = z.object({
  enabled: z.boolean().default(false),
  ranges: z.array(TimeRangeSchema).default([]),
});

export const BusinessAvailabilitySchema = z.object({
  Mon: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
  Tue: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
  Wed: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
  Thu: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
  Fri: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
  Sat: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
  Sun: DayAvailabilitySchema.default({ enabled: false, ranges: [] }),
});

export const AvailabilityScheduleSchema = z.object({
  business: BusinessAvailabilitySchema,
  personal: z.array(TimeSlotSchema).default([]),
  family: z.array(TimeSlotSchema).default([]),
});

// ═══════════════════════════════════════════════════════════════════════════════
// USER PROFILE
// ═══════════════════════════════════════════════════════════════════════════════

export const CelanderUserProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(1),
  displayName: z.string().min(1),
  bio: z.string().optional(),
  avatar: z.string().optional(),
  availability: AvailabilityScheduleSchema,
  badges: z.array(z.string()).default([]),
  stats: z
    .object({
      hosted: z.number().default(0),
      attended: z.number().default(0),
      noShows: z.number().default(0), // Shame counter
      friendsMade: z.number().default(0),
      streakWeeks: z.number().default(0),
    })
    .default({}),
  preferences: z
    .object({
      defaultView: ViewTypeSchema.default('family'),
      allowSMS: z.boolean().default(false),
      allowEmailReminders: z.boolean().default(true),
    })
    .default({}),
});

// ═══════════════════════════════════════════════════════════════════════════════
// BUSINESS: Booking Links (Calendly-style)
// ═══════════════════════════════════════════════════════════════════════════════

export const BookingLinkSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(3).max(50),
  title: z.string().min(1),
  description: z.string().optional(),
  duration: z.number().min(5).max(480), // minutes
  availabilityType: z.enum(['business', 'personal', 'custom']).default('business'),
  bufferMinutes: z.number().default(0),
  maxAdvanceDays: z.number().default(30),
  minAdvanceHours: z.number().default(1),
  color: z.string().default('#3B82F6'),
  isEnabled: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const BusinessMeetingSchema = z.object({
  id: z.string().uuid(),
  bookingLinkId: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  date: z.date(),
  duration: z.number(),
  clientName: z.string(),
  clientEmail: z.string().email(),
  clientPhone: z.string().optional(),
  meetingLink: z.string().url().optional(),
  location: z.string().optional(),
  status: z.enum(['scheduled', 'confirmed', 'completed', 'cancelled', 'no-show']),
  remindersSent: z
    .array(
      z.object({
        type: z.enum(['email', 'sms']),
        sentAt: z.date(),
      })
    )
    .default([]),
  createdAt: z.date(),
});

// ═══════════════════════════════════════════════════════════════════════════════
// PERSONAL: Friend Groups & Open Invites (Partiful-style)
// ═══════════════════════════════════════════════════════════════════════════════

export const FriendGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  emoji: z.string().optional(),
  description: z.string().optional(),
  members: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      addedAt: z.date(),
    })
  ),
  isDefault: z.boolean().default(false),
  createdAt: z.date(),
  draftIdeas: z.array(z.string()).default([]),
});

export const ParticipantSchema = z.object({
  name: z.string(),
  email: z.string().email().optional(),
  isHost: z.boolean().default(false),
});

export const OpenInviteSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  slot: TimeSlotSchema,
  startDate: z.date().optional(), // Exact start date/time (new)
  endDate: z.date().optional(), // Exact end date/time (new)
  groupId: z.string().uuid().optional(), // If tied to specific group
  maxGuests: z.number().optional(), // null = unlimited
  currentGuests: z.number().default(0),
  openToFriends: z.boolean().default(true), // Friends can bring friends
  status: z.enum(['open', 'full', 'closed', 'completed', 'confirmed', 'cancelled']),
  attendees: z
    .array(
      z.object({
        name: z.string(),
        email: z.string().optional(),
        rsvpAt: z.date(),
        attended: z.boolean().optional(), // For no-show tracking
      })
    )
    .default([]),
  participants: z.array(ParticipantSchema).default([]),
  openToGroup: z.boolean().default(false),
  isPublic: z.boolean().default(false),
  showParticipantNames: z.boolean().default(true),
  note: z.string().optional(),
  createdAt: z.date(),
});

export const HangoutRequestSchema = z.object({
  id: z.string().uuid(),
  requesterName: z.string().min(1),
  requesterEmail: z.string().email().optional(),
  requesterNote: z.string().optional(),
  requestedSlot: TimeSlotSchema,
  status: z.enum(['pending', 'accepted', 'declined']),
  createdAt: z.date(),
  openToGroup: z.boolean().default(false),
  isPublic: z.boolean().default(false),
});

// ═══════════════════════════════════════════════════════════════════════════════
// FAMILY: Shared Calendar (Skylight-style)
// ═══════════════════════════════════════════════════════════════════════════════

export const FamilyMemberSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  role: z.enum(['admin', 'parent', 'child', 'other']),
  color: z.string(),
  avatar: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  canAddEvents: z.boolean().default(true),
  canEditOthers: z.boolean().default(false),
  joinedAt: z.date(),
});

export const FamilyEventSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  emoji: z.string().optional(),
  date: z.date(),
  timeSlot: TimeSlotSchema.optional(),
  location: z.string().optional(),
  organizerId: z.string().uuid(), // Family member who created it
  attendees: z.array(z.string().uuid()).default([]), // Family member IDs
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
  reminder: z
    .object({
      enabled: z.boolean().default(true),
      minutesBefore: z.number().default(30),
    })
    .default({}),
  status: z.enum(['upcoming', 'in-progress', 'completed', 'cancelled']),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const FamilyScheduleSchema = z.object({
  id: z.string().uuid(),
  familyName: z.string().min(1),
  members: z.array(FamilyMemberSchema),
  events: z.array(FamilyEventSchema),
  shareCode: z.string().optional(), // For inviting new members
  createdAt: z.date(),
  updatedAt: z.date(),
});

// ═══════════════════════════════════════════════════════════════════════════════
// GAMIFICATION: Badges
// ═══════════════════════════════════════════════════════════════════════════════

export const CelanderBadgeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  icon: z.string(),
  viewType: ViewTypeSchema.optional(), // Specific to a view, or null for all
  requirement: z.object({
    type: z.enum(['hosted', 'attended', 'noShows', 'friendsMade', 'streakWeeks', 'special']),
    threshold: z.number().optional(),
  }),
});

// ═══════════════════════════════════════════════════════════════════════════════
// TYPE EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export type CelanderUserProfile = z.infer<typeof CelanderUserProfileSchema>;
export type BookingLink = z.infer<typeof BookingLinkSchema>;
export type BusinessMeeting = z.infer<typeof BusinessMeetingSchema>;
export type FriendGroup = z.infer<typeof FriendGroupSchema>;
export type OpenInvite = z.infer<typeof OpenInviteSchema>;
export type HangoutRequest = z.infer<typeof HangoutRequestSchema>;
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;
export type FamilyEvent = z.infer<typeof FamilyEventSchema>;
export type FamilySchedule = z.infer<typeof FamilyScheduleSchema>;
export type CelanderBadge = z.infer<typeof CelanderBadgeSchema>;
export type TimeSlot = z.infer<typeof TimeSlotSchema>;
export type TimeRange = z.infer<typeof TimeRangeSchema>;
export type DayAvailability = z.infer<typeof DayAvailabilitySchema>;
export type BusinessAvailability = z.infer<typeof BusinessAvailabilitySchema>;
export type AvailabilitySchedule = z.infer<typeof AvailabilityScheduleSchema>;

// Legacy/Alias types for backward compatibility
export type Friend = FamilyMember;
export type Event = FamilyEvent;
export type Booking = OpenInvite;

// ═══════════════════════════════════════════════════════════════════════════════
// VIEW CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export const VIEW_HUES = {
  business: {
    primary: '#3B82F6',
    accent: '#60A5FA',
    name: 'Business',
    description: 'Professional scheduling and client meetings',
  },
  personal: {
    primary: '#F59E0B',
    accent: '#FBBF24',
    name: 'Personal',
    description: 'Friend groups and social hangouts',
  },
  family: {
    primary: '#10B981',
    accent: '#34D399',
    name: 'Family',
    description: 'Shared family calendar',
  },
} as const;

export type ViewHue = (typeof VIEW_HUES)[ViewType];

// ═══════════════════════════════════════════════════════════════════════════════
// GAMIFICATION: CelanderBadge Definitions
// ═══════════════════════════════════════════════════════════════════════════════

export const BADGES: CelanderBadge[] = [
  {
    id: 'first-hangout',
    name: 'First Hangout',
    description: 'Host your first hangout',
    icon: '🎉',
    requirement: { type: 'hosted', threshold: 1 },
  },
  {
    id: 'social-butterfly',
    name: 'Social Butterfly',
    description: 'Host 5 hangouts',
    icon: '🦋',
    requirement: { type: 'hosted', threshold: 5 },
  },
  {
    id: 'party-host',
    name: 'Party Host',
    description: 'Host 10 hangouts',
    icon: '🎊',
    requirement: { type: 'hosted', threshold: 10 },
  },
  {
    id: 'regular',
    name: 'Regular',
    description: 'Attend 5 hangouts',
    icon: '🤝',
    requirement: { type: 'attended', threshold: 5 },
  },
  {
    id: 'socialite',
    name: 'Socialite',
    description: 'Attend 10 hangouts',
    icon: '⭐',
    requirement: { type: 'attended', threshold: 10 },
  },
  {
    id: 'connector',
    name: 'Connector',
    description: 'Make 10 new friends',
    icon: '🔗',
    requirement: { type: 'friendsMade', threshold: 10 },
  },
  {
    id: 'streak-4',
    name: 'On a Roll',
    description: '4 week streak',
    icon: '🔥',
    requirement: { type: 'streakWeeks', threshold: 4 },
  },
  {
    id: 'streak-12',
    name: 'Social Streak',
    description: '12 week streak',
    icon: '🏆',
    requirement: { type: 'streakWeeks', threshold: 12 },
  },
  {
    id: 'reliable',
    name: 'Reliable',
    description: 'Never miss a hangout',
    icon: '✅',
    requirement: { type: 'special' },
  },
];
