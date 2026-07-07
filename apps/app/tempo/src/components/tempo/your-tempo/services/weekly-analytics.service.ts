/**
 * Weekly Analytics Service
 *
 * Premium analytics engine for generating insights from session debriefs.
 * Provides trend analysis, correlations, word extraction, and AI-enhanced summaries.
 *
 * Features:
 * - Rating trend analysis (daily patterns, week-over-week)
 * - Correlation detection (what factors drive productivity)
 * - Word/theme extraction from journal entries
 * - AI-enhanced executive summary (with fallback)
 * - Comparative analysis
 *
 * Part of tempo_extras premium subscription.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { YourTempoStorageService } from './your-tempo-storage.service';
import { AccomplishmentsService } from './accomplishments.service';
import { formatLocalDate, parseLocalDate } from '../../lib/date-utils';
import { stripAllSyntax } from '../utils/extraction';
import type { SessionDebrief, SessionRatings, JournalSectionType } from '../types';

const log = logger.create('WeeklyAnalytics');

// ============================================================================
// TYPES
// ============================================================================

/** Day of week analysis */
export interface DayOfWeekPattern {
  dayName: string;
  dayIndex: number; // 0 = Sunday, 1 = Monday, etc.
  sessionCount: number;
  avgProductivity: number | null;
  avgFocus: number | null;
  avgEnergy: number | null;
  avgStress: number | null;
  avgSatisfaction: number | null;
}

/** Rating trend over the period */
export interface RatingTrend {
  metric: keyof SessionRatings;
  values: Array<{ date: string; value: number }>;
  average: number;
  min: number;
  max: number;
  trend: 'improving' | 'declining' | 'stable';
  changeFromStart: number; // Difference from first to last value
}

/** Correlation between a factor and productivity */
export interface CorrelationInsight {
  factor: string;
  factorType: 'tag' | 'mention' | 'day' | 'metric' | 'journal';
  correlation: 'positive' | 'negative' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
  description: string;
  /** Average productivity when factor is present vs absent */
  avgWithFactor: number;
  avgWithoutFactor: number;
  occurrences: number;
}

/** Word frequency from journal entries */
export interface WordFrequency {
  word: string;
  count: number;
  /** Which journal sections this word appeared in */
  sections: JournalSectionType[];
}

/** Theme extracted from journal content */
export interface ExtractedTheme {
  theme: string;
  keywords: string[];
  sentiment: 'positive' | 'negative' | 'neutral';
  frequency: number;
  /** Sample excerpts containing this theme */
  excerpts: string[];
}

/** Week-over-week comparison */
export interface WeekComparison {
  metric: string;
  thisWeek: number;
  lastWeek: number | null;
  change: number | null;
  changePercent: number | null;
  trend: 'up' | 'down' | 'same' | 'new';
}

/** Complete analytics result */
export interface WeeklyAnalytics {
  /** Period covered */
  periodStart: string;
  periodEnd: string;
  periodLabel: string;

  /** Basic stats */
  sessionCount: number;
  debriefCount: number;
  totalFocusMinutes: number;
  totalTasksCompleted: number;

  /** Average ratings for the period */
  averageRatings: SessionRatings;

  /** Day-of-week patterns */
  dayOfWeekPatterns: DayOfWeekPattern[];

  /** Rating trends over time */
  ratingTrends: RatingTrend[];

  /** Correlations and insights */
  correlations: CorrelationInsight[];

  /** Top words from journal entries */
  topWords: WordFrequency[];

  /** Extracted themes */
  themes: ExtractedTheme[];

  /** Week-over-week comparisons */
  weekComparisons: WeekComparison[];

  /** AI-generated or rule-based executive summary */
  executiveSummary: string;

  /** Key insights (bullet points) */
  keyInsights: string[];

  /** Recommendations based on patterns */
  recommendations: string[];

  /** Whether AI was used for summary */
  aiEnhanced: boolean;

  /** Generation timestamp */
  generatedAt: string;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get Monday-Sunday date range for a week
 */
export function getWeekDateRange(weeksAgo: number = 0): { start: string; end: string } {
  const now = new Date();
  const currentDay = now.getDay();
  const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;

  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset - weeksAgo * 7);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return {
    start: formatLocalDate(monday),
    end: formatLocalDate(sunday),
  };
}

/**
 * Format date range for display
 */
function formatDateRange(start: string, end: string): string {
  const startDate = parseLocalDate(start);
  const endDate = parseLocalDate(end);

  const startMonth = startDate.toLocaleDateString('en-US', { month: 'short' });
  const endMonth = endDate.toLocaleDateString('en-US', { month: 'short' });
  const startDay = startDate.getDate();
  const endDay = endDate.getDate();
  const year = endDate.getFullYear();

  if (startMonth === endMonth) {
    return `${startMonth} ${startDay}-${endDay}, ${year}`;
  }
  return `${startMonth} ${startDay} - ${endMonth} ${endDay}, ${year}`;
}

/**
 * Calculate average ratings from debriefs
 */
function calculateAverageRatings(debriefs: SessionDebrief[]): SessionRatings {
  if (debriefs.length === 0) {
    return { productivity: 0, focus: 0, energy: 0, stress: 0, satisfaction: 0 };
  }

  const sums = debriefs.reduce(
    (acc, d) => ({
      productivity: acc.productivity + d.ratings.productivity,
      focus: acc.focus + d.ratings.focus,
      energy: acc.energy + d.ratings.energy,
      stress: acc.stress + d.ratings.stress,
      satisfaction: acc.satisfaction + d.ratings.satisfaction,
    }),
    { productivity: 0, focus: 0, energy: 0, stress: 0, satisfaction: 0 }
  );

  const count = debriefs.length;
  return {
    productivity: Math.round((sums.productivity / count) * 10) / 10,
    focus: Math.round((sums.focus / count) * 10) / 10,
    energy: Math.round((sums.energy / count) * 10) / 10,
    stress: Math.round((sums.stress / count) * 10) / 10,
    satisfaction: Math.round((sums.satisfaction / count) * 10) / 10,
  };
}

/**
 * Determine trend direction from values
 */
function determineTrend(
  values: number[],
  threshold: number = 0.5
): 'improving' | 'declining' | 'stable' {
  if (values.length < 2) return 'stable';

  // Compare first half average to second half average
  const midpoint = Math.floor(values.length / 2);
  const firstHalf = values.slice(0, midpoint);
  const secondHalf = values.slice(midpoint);

  const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

  const diff = secondAvg - firstAvg;

  if (diff > threshold) return 'improving';
  if (diff < -threshold) return 'declining';
  return 'stable';
}

// ============================================================================
// STOP WORDS for word frequency analysis
// ============================================================================

const STOP_WORDS = new Set([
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
  'been',
  'be',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'may',
  'might',
  'must',
  'shall',
  'can',
  'need',
  'dare',
  'ought',
  'used',
  'i',
  'me',
  'my',
  'myself',
  'we',
  'our',
  'ours',
  'ourselves',
  'you',
  'your',
  'yours',
  'yourself',
  'yourselves',
  'he',
  'him',
  'his',
  'himself',
  'she',
  'her',
  'hers',
  'herself',
  'it',
  'its',
  'itself',
  'they',
  'them',
  'their',
  'theirs',
  'themselves',
  'what',
  'which',
  'who',
  'whom',
  'this',
  'that',
  'these',
  'those',
  'am',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'having',
  'do',
  'does',
  'did',
  'doing',
  'a',
  'an',
  'the',
  'and',
  'but',
  'if',
  'or',
  'because',
  'as',
  'until',
  'while',
  'of',
  'at',
  'by',
  'for',
  'with',
  'about',
  'against',
  'between',
  'into',
  'through',
  'during',
  'before',
  'after',
  'above',
  'below',
  'to',
  'from',
  'up',
  'down',
  'in',
  'out',
  'on',
  'off',
  'over',
  'under',
  'again',
  'further',
  'then',
  'once',
  'here',
  'there',
  'when',
  'where',
  'why',
  'how',
  'all',
  'each',
  'few',
  'more',
  'most',
  'other',
  'some',
  'such',
  'no',
  'nor',
  'not',
  'only',
  'own',
  'same',
  'so',
  'than',
  'too',
  'very',
  's',
  't',
  'can',
  'will',
  'just',
  'don',
  'should',
  'now',
  'd',
  'll',
  'm',
  'o',
  're',
  've',
  'y',
  'ain',
  'aren',
  'couldn',
  'didn',
  'doesn',
  'hadn',
  'hasn',
  'haven',
  'isn',
  'ma',
  'mightn',
  'mustn',
  'needn',
  'shan',
  'shouldn',
  'wasn',
  'weren',
  'won',
  'wouldn',
  'also',
  'got',
  'get',
  'getting',
  'going',
  'went',
  'really',
  'today',
  'day',
  'time',
  'work',
  'working',
  'worked',
  'thing',
  'things',
  'lot',
  'bit',
  'much',
  'many',
  'well',
  'good',
  'great',
  'like',
  'feel',
  'felt',
  'feeling',
  'think',
  'thought',
  'know',
  'knew',
  'make',
  'made',
  'making',
]);

// ============================================================================
// ANALYSIS FUNCTIONS
// ============================================================================

/**
 * Analyze day-of-week patterns
 */
function analyzeDayOfWeekPatterns(debriefs: SessionDebrief[]): DayOfWeekPattern[] {
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayData: Map<number, SessionDebrief[]> = new Map();

  // Group debriefs by day of week
  for (const debrief of debriefs) {
    const date = parseLocalDate(debrief.sessionDate);
    const dayIndex = date.getDay();
    const existing = dayData.get(dayIndex) || [];
    existing.push(debrief);
    dayData.set(dayIndex, existing);
  }

  // Calculate averages for each day
  return dayNames.map((dayName, dayIndex) => {
    const dayDebriefs = dayData.get(dayIndex) || [];
    const avgRatings = dayDebriefs.length > 0 ? calculateAverageRatings(dayDebriefs) : null;

    return {
      dayName,
      dayIndex,
      sessionCount: dayDebriefs.length,
      avgProductivity: avgRatings?.productivity ?? null,
      avgFocus: avgRatings?.focus ?? null,
      avgEnergy: avgRatings?.energy ?? null,
      avgStress: avgRatings?.stress ?? null,
      avgSatisfaction: avgRatings?.satisfaction ?? null,
    };
  });
}

/**
 * Analyze rating trends over time
 */
function analyzeRatingTrends(debriefs: SessionDebrief[]): RatingTrend[] {
  const metrics: (keyof SessionRatings)[] = [
    'productivity',
    'focus',
    'energy',
    'stress',
    'satisfaction',
  ];

  // Sort by date
  const sorted = [...debriefs].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));

  return metrics.map((metric) => {
    const values = sorted.map((d) => ({
      date: d.sessionDate,
      value: d.ratings[metric],
    }));

    const numericValues = values.map((v) => v.value);
    const avg =
      numericValues.length > 0
        ? numericValues.reduce((a, b) => a + b, 0) / numericValues.length
        : 0;

    const changeFromStart =
      numericValues.length >= 2 ? numericValues[numericValues.length - 1] - numericValues[0] : 0;

    return {
      metric,
      values,
      average: Math.round(avg * 10) / 10,
      min: numericValues.length > 0 ? Math.min(...numericValues) : 0,
      max: numericValues.length > 0 ? Math.max(...numericValues) : 0,
      trend: determineTrend(numericValues),
      changeFromStart: Math.round(changeFromStart * 10) / 10,
    };
  });
}

/**
 * Extract word frequencies from journal entries
 */
function extractWordFrequencies(debriefs: SessionDebrief[]): WordFrequency[] {
  const wordCounts: Map<string, { count: number; sections: Set<JournalSectionType> }> = new Map();

  for (const debrief of debriefs) {
    for (const journal of debrief.journal) {
      if (!journal.content.trim()) continue;

      // Strip mentions and tags, get plain text
      const plainText = stripAllSyntax(journal.content);

      // Tokenize: lowercase, split on non-word chars
      const words = plainText
        .toLowerCase()
        .split(/[^a-z']+/)
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

      for (const word of words) {
        const existing = wordCounts.get(word) || {
          count: 0,
          sections: new Set<JournalSectionType>(),
        };
        existing.count++;
        existing.sections.add(journal.type as JournalSectionType);
        wordCounts.set(word, existing);
      }
    }
  }

  // Convert to array and sort by count
  return Array.from(wordCounts.entries())
    .map(([word, data]) => ({
      word,
      count: data.count,
      sections: Array.from(data.sections),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 50); // Top 50 words
}

/**
 * Extract themes from journal content
 */
function extractThemes(debriefs: SessionDebrief[]): ExtractedTheme[] {
  // Theme detection patterns
  const themePatterns: Array<{
    theme: string;
    keywords: string[];
    sentiment: 'positive' | 'negative' | 'neutral';
  }> = [
    {
      theme: 'Meetings & Collaboration',
      keywords: [
        'meeting',
        'meetings',
        'call',
        'calls',
        'sync',
        'standup',
        'team',
        'collaboration',
        'discuss',
        'discussion',
      ],
      sentiment: 'neutral',
    },
    {
      theme: 'Deep Work & Focus',
      keywords: [
        'focus',
        'focused',
        'deep',
        'flow',
        'concentration',
        'uninterrupted',
        'heads-down',
        'zone',
      ],
      sentiment: 'positive',
    },
    {
      theme: 'Deadlines & Pressure',
      keywords: [
        'deadline',
        'deadlines',
        'urgent',
        'asap',
        'rush',
        'crunch',
        'pressure',
        'due',
        'overdue',
      ],
      sentiment: 'negative',
    },
    {
      theme: 'Learning & Growth',
      keywords: [
        'learned',
        'learning',
        'discovered',
        'realized',
        'understand',
        'figured',
        'insight',
        'aha',
      ],
      sentiment: 'positive',
    },
    {
      theme: 'Blockers & Frustrations',
      keywords: [
        'blocked',
        'blocker',
        'stuck',
        'frustrated',
        'frustrating',
        'annoying',
        'waiting',
        'delayed',
        'impediment',
      ],
      sentiment: 'negative',
    },
    {
      theme: 'Accomplishments & Progress',
      keywords: [
        'completed',
        'finished',
        'done',
        'shipped',
        'launched',
        'released',
        'achieved',
        'accomplished',
        'progress',
      ],
      sentiment: 'positive',
    },
    {
      theme: 'Planning & Organization',
      keywords: [
        'plan',
        'planning',
        'organized',
        'prioritize',
        'prioritized',
        'roadmap',
        'backlog',
        'sprint',
      ],
      sentiment: 'neutral',
    },
    {
      theme: 'Technical Challenges',
      keywords: [
        'bug',
        'bugs',
        'debug',
        'debugging',
        'error',
        'errors',
        'fix',
        'issue',
        'issues',
        'broken',
      ],
      sentiment: 'negative',
    },
    {
      theme: 'Communication',
      keywords: [
        'email',
        'emails',
        'slack',
        'message',
        'messages',
        'respond',
        'reply',
        'clarify',
        'explain',
      ],
      sentiment: 'neutral',
    },
    {
      theme: 'Energy & Wellness',
      keywords: [
        'tired',
        'exhausted',
        'energized',
        'rested',
        'sleep',
        'break',
        'breaks',
        'rest',
        'recharged',
      ],
      sentiment: 'neutral',
    },
  ];

  const themeResults: Map<
    string,
    {
      keywords: string[];
      sentiment: 'positive' | 'negative' | 'neutral';
      count: number;
      excerpts: string[];
    }
  > = new Map();

  // Scan all journal content
  for (const debrief of debriefs) {
    for (const journal of debrief.journal) {
      if (!journal.content.trim()) continue;

      const lowerContent = journal.content.toLowerCase();

      for (const pattern of themePatterns) {
        const matchedKeywords = pattern.keywords.filter((kw) => lowerContent.includes(kw));

        if (matchedKeywords.length > 0) {
          const existing = themeResults.get(pattern.theme) || {
            keywords: [],
            sentiment: pattern.sentiment,
            count: 0,
            excerpts: [],
          };

          existing.count++;
          existing.keywords = [...new Set([...existing.keywords, ...matchedKeywords])];

          // Add excerpt (truncated)
          if (existing.excerpts.length < 3) {
            const excerpt =
              journal.content.length > 100
                ? journal.content.substring(0, 100) + '...'
                : journal.content;
            existing.excerpts.push(excerpt);
          }

          themeResults.set(pattern.theme, existing);
        }
      }
    }
  }

  // Convert to array and sort by frequency
  return Array.from(themeResults.entries())
    .map(([theme, data]) => ({
      theme,
      keywords: data.keywords,
      sentiment: data.sentiment,
      frequency: data.count,
      excerpts: data.excerpts,
    }))
    .sort((a, b) => b.frequency - a.frequency);
}

/**
 * Detect correlations between factors and productivity
 */
function detectCorrelations(debriefs: SessionDebrief[]): CorrelationInsight[] {
  const insights: CorrelationInsight[] = [];

  if (debriefs.length < 3) {
    return insights; // Need enough data for meaningful correlations
  }

  const avgProductivity =
    debriefs.reduce((sum, d) => sum + d.ratings.productivity, 0) / debriefs.length;

  // 1. Tag correlations
  const tagProductivity: Map<string, number[]> = new Map();
  for (const debrief of debriefs) {
    for (const tag of debrief.extracted.tags) {
      const existing = tagProductivity.get(tag.name) || [];
      existing.push(debrief.ratings.productivity);
      tagProductivity.set(tag.name, existing);
    }
  }

  for (const [tag, productivities] of tagProductivity) {
    if (productivities.length < 2) continue;

    const avgWithTag = productivities.reduce((a, b) => a + b, 0) / productivities.length;
    const diff = avgWithTag - avgProductivity;

    if (Math.abs(diff) > 0.5) {
      insights.push({
        factor: `#${tag}`,
        factorType: 'tag',
        correlation: diff > 0 ? 'positive' : 'negative',
        strength: Math.abs(diff) > 1.5 ? 'strong' : Math.abs(diff) > 0.8 ? 'moderate' : 'weak',
        description: `Days with #${tag} had ${diff > 0 ? 'higher' : 'lower'} productivity (${avgWithTag.toFixed(1)} vs ${avgProductivity.toFixed(1)} avg)`,
        avgWithFactor: Math.round(avgWithTag * 10) / 10,
        avgWithoutFactor: Math.round(avgProductivity * 10) / 10,
        occurrences: productivities.length,
      });
    }
  }

  // 2. Mention correlations
  const mentionProductivity: Map<string, number[]> = new Map();
  for (const debrief of debriefs) {
    for (const mention of debrief.extracted.mentions) {
      const existing = mentionProductivity.get(mention.name) || [];
      existing.push(debrief.ratings.productivity);
      mentionProductivity.set(mention.name, existing);
    }
  }

  for (const [name, productivities] of mentionProductivity) {
    if (productivities.length < 2) continue;

    const avgWithMention = productivities.reduce((a, b) => a + b, 0) / productivities.length;
    const diff = avgWithMention - avgProductivity;

    if (Math.abs(diff) > 0.5) {
      insights.push({
        factor: `@${name}`,
        factorType: 'mention',
        correlation: diff > 0 ? 'positive' : 'negative',
        strength: Math.abs(diff) > 1.5 ? 'strong' : Math.abs(diff) > 0.8 ? 'moderate' : 'weak',
        description: `Days involving @${name} had ${diff > 0 ? 'higher' : 'lower'} productivity (${avgWithMention.toFixed(1)} vs ${avgProductivity.toFixed(1)} avg)`,
        avgWithFactor: Math.round(avgWithMention * 10) / 10,
        avgWithoutFactor: Math.round(avgProductivity * 10) / 10,
        occurrences: productivities.length,
      });
    }
  }

  // 3. Energy-Productivity correlation
  const highEnergyDays = debriefs.filter((d) => d.ratings.energy >= 7);
  const lowEnergyDays = debriefs.filter((d) => d.ratings.energy <= 4);

  if (highEnergyDays.length >= 2 && lowEnergyDays.length >= 2) {
    const avgHighEnergy =
      highEnergyDays.reduce((sum, d) => sum + d.ratings.productivity, 0) / highEnergyDays.length;
    const avgLowEnergy =
      lowEnergyDays.reduce((sum, d) => sum + d.ratings.productivity, 0) / lowEnergyDays.length;
    const diff = avgHighEnergy - avgLowEnergy;

    if (Math.abs(diff) > 0.5) {
      insights.push({
        factor: 'High energy (7+)',
        factorType: 'metric',
        correlation: 'positive',
        strength: diff > 2 ? 'strong' : diff > 1 ? 'moderate' : 'weak',
        description: `High-energy days had ${diff.toFixed(1)} points higher productivity (${avgHighEnergy.toFixed(1)} vs ${avgLowEnergy.toFixed(1)})`,
        avgWithFactor: Math.round(avgHighEnergy * 10) / 10,
        avgWithoutFactor: Math.round(avgLowEnergy * 10) / 10,
        occurrences: highEnergyDays.length,
      });
    }
  }

  // 4. Stress-Productivity correlation
  const highStressDays = debriefs.filter((d) => d.ratings.stress >= 7);
  const lowStressDays = debriefs.filter((d) => d.ratings.stress <= 4);

  if (highStressDays.length >= 2 && lowStressDays.length >= 2) {
    const avgHighStress =
      highStressDays.reduce((sum, d) => sum + d.ratings.productivity, 0) / highStressDays.length;
    const avgLowStress =
      lowStressDays.reduce((sum, d) => sum + d.ratings.productivity, 0) / lowStressDays.length;
    const diff = avgLowStress - avgHighStress;

    if (Math.abs(diff) > 0.5) {
      insights.push({
        factor: 'Low stress (4 or below)',
        factorType: 'metric',
        correlation: 'positive',
        strength: diff > 2 ? 'strong' : diff > 1 ? 'moderate' : 'weak',
        description: `Low-stress days had ${diff.toFixed(1)} points higher productivity (${avgLowStress.toFixed(1)} vs ${avgHighStress.toFixed(1)})`,
        avgWithFactor: Math.round(avgLowStress * 10) / 10,
        avgWithoutFactor: Math.round(avgHighStress * 10) / 10,
        occurrences: lowStressDays.length,
      });
    }
  }

  // Sort by strength
  const strengthOrder = { strong: 0, moderate: 1, weak: 2 };
  return insights.sort((a, b) => strengthOrder[a.strength] - strengthOrder[b.strength]);
}

/**
 * Generate week-over-week comparisons
 */
async function generateWeekComparisons(
  thisWeekDebriefs: SessionDebrief[],
  lastWeekStart: string,
  lastWeekEnd: string
): Promise<WeekComparison[]> {
  const comparisons: WeekComparison[] = [];

  // Get last week's data
  const lastWeekDebriefs = YourTempoStorageService.getDebriefsByDateRange(
    lastWeekStart,
    lastWeekEnd
  );

  // Session count
  comparisons.push(createComparison('Sessions', thisWeekDebriefs.length, lastWeekDebriefs.length));

  // Average ratings
  const thisWeekAvg = calculateAverageRatings(thisWeekDebriefs);
  const lastWeekAvg =
    lastWeekDebriefs.length > 0 ? calculateAverageRatings(lastWeekDebriefs) : null;

  comparisons.push(
    createComparison('Productivity', thisWeekAvg.productivity, lastWeekAvg?.productivity ?? null)
  );
  comparisons.push(createComparison('Focus', thisWeekAvg.focus, lastWeekAvg?.focus ?? null));
  comparisons.push(createComparison('Energy', thisWeekAvg.energy, lastWeekAvg?.energy ?? null));
  comparisons.push(createComparison('Stress', thisWeekAvg.stress, lastWeekAvg?.stress ?? null));
  comparisons.push(
    createComparison('Satisfaction', thisWeekAvg.satisfaction, lastWeekAvg?.satisfaction ?? null)
  );

  // Task count (from accomplishments service)
  try {
    const thisWeekSummary = await AccomplishmentsService.getAccomplishmentSummary(
      thisWeekDebriefs[0]?.sessionDate || formatLocalDate(new Date()),
      thisWeekDebriefs[thisWeekDebriefs.length - 1]?.sessionDate || formatLocalDate(new Date()),
      'weekly'
    );
    const lastWeekSummary =
      lastWeekDebriefs.length > 0
        ? await AccomplishmentsService.getAccomplishmentSummary(
            lastWeekStart,
            lastWeekEnd,
            'weekly'
          )
        : null;

    comparisons.push(
      createComparison(
        'Tasks Completed',
        thisWeekSummary.taskCount,
        lastWeekSummary?.taskCount ?? null
      )
    );
    comparisons.push(
      createComparison(
        'Focus Minutes',
        thisWeekSummary.focusMinutes,
        lastWeekSummary?.focusMinutes ?? null
      )
    );
  } catch {
    log.warn('Could not fetch accomplishment summaries for comparison');
  }

  return comparisons;
}

function createComparison(
  metric: string,
  thisWeek: number,
  lastWeek: number | null
): WeekComparison {
  if (lastWeek === null) {
    return {
      metric,
      thisWeek,
      lastWeek: null,
      change: null,
      changePercent: null,
      trend: 'new',
    };
  }

  const change = thisWeek - lastWeek;
  const changePercent = lastWeek !== 0 ? (change / lastWeek) * 100 : null;

  let trend: 'up' | 'down' | 'same';
  if (Math.abs(change) < 0.1) {
    trend = 'same';
  } else {
    trend = change > 0 ? 'up' : 'down';
  }

  return {
    metric,
    thisWeek: Math.round(thisWeek * 10) / 10,
    lastWeek: Math.round(lastWeek * 10) / 10,
    change: Math.round(change * 10) / 10,
    changePercent: changePercent !== null ? Math.round(changePercent) : null,
    trend,
  };
}

/**
 * Generate executive summary (rule-based fallback)
 */
function generateRuleBasedSummary(
  debriefs: SessionDebrief[],
  avgRatings: SessionRatings,
  themes: ExtractedTheme[],
  correlations: CorrelationInsight[],
  comparisons: WeekComparison[]
): string {
  if (debriefs.length === 0) {
    return 'No sessions were tracked this week. Start tracking your productivity to generate insights.';
  }

  const parts: string[] = [];

  // Opening with session count and productivity
  const productivityDesc =
    avgRatings.productivity >= 7
      ? 'highly productive'
      : avgRatings.productivity >= 5
        ? 'moderately productive'
        : 'challenging in terms of productivity';

  parts.push(
    `This week you tracked ${debriefs.length} session${debriefs.length !== 1 ? 's' : ''}, with an overall ${productivityDesc} period (avg ${avgRatings.productivity}/10).`
  );

  // Week-over-week productivity change
  const productivityComparison = comparisons.find((c) => c.metric === 'Productivity');
  if (
    productivityComparison &&
    productivityComparison.change !== null &&
    productivityComparison.change !== 0
  ) {
    const direction = productivityComparison.change > 0 ? 'up' : 'down';
    parts.push(
      `Productivity was ${direction} ${Math.abs(productivityComparison.change).toFixed(1)} points from last week.`
    );
  }

  // Top theme
  if (themes.length > 0) {
    const topTheme = themes[0];
    parts.push(`Your dominant theme was "${topTheme.theme}" (${topTheme.frequency} mentions).`);
  }

  // Key correlation
  if (correlations.length > 0) {
    const topCorrelation = correlations[0];
    if (topCorrelation.strength === 'strong' || topCorrelation.strength === 'moderate') {
      parts.push(topCorrelation.description + '.');
    }
  }

  // Stress check
  if (avgRatings.stress >= 7) {
    parts.push(
      'Elevated stress levels were noted - consider reviewing workload or scheduling breaks.'
    );
  } else if (avgRatings.stress <= 3 && avgRatings.productivity >= 7) {
    parts.push('Great balance achieved - high productivity with low stress.');
  }

  return parts.join(' ');
}

/**
 * Generate key insights (bullet points)
 */
function generateKeyInsights(
  debriefs: SessionDebrief[],
  avgRatings: SessionRatings,
  dayPatterns: DayOfWeekPattern[],
  trends: RatingTrend[],
  themes: ExtractedTheme[],
  correlations: CorrelationInsight[]
): string[] {
  const insights: string[] = [];

  if (debriefs.length === 0) return insights;

  // Best day of week
  const daysWithData = dayPatterns.filter((d) => d.sessionCount > 0 && d.avgProductivity !== null);
  if (daysWithData.length > 1) {
    const bestDay = daysWithData.reduce((best, day) =>
      (day.avgProductivity ?? 0) > (best.avgProductivity ?? 0) ? day : best
    );
    insights.push(
      `Your most productive day was ${bestDay.dayName} (avg ${bestDay.avgProductivity}/10)`
    );
  }

  // Trend insights
  const productivityTrend = trends.find((t) => t.metric === 'productivity');
  if (productivityTrend && productivityTrend.trend !== 'stable') {
    insights.push(
      `Productivity ${productivityTrend.trend === 'improving' ? 'improved' : 'declined'} over the week (${productivityTrend.changeFromStart > 0 ? '+' : ''}${productivityTrend.changeFromStart} points)`
    );
  }

  // Energy-focus relationship
  if (avgRatings.energy >= 7 && avgRatings.focus >= 7) {
    insights.push('High energy correlated with strong focus this week');
  } else if (avgRatings.energy <= 4) {
    insights.push('Low energy may have impacted your focus and productivity');
  }

  // Theme insights
  const negativeThemes = themes.filter((t) => t.sentiment === 'negative');
  const positiveThemes = themes.filter((t) => t.sentiment === 'positive');

  if (negativeThemes.length > positiveThemes.length) {
    insights.push(`Challenging themes dominated: ${negativeThemes.map((t) => t.theme).join(', ')}`);
  } else if (positiveThemes.length > 0) {
    insights.push(`Positive themes observed: ${positiveThemes.map((t) => t.theme).join(', ')}`);
  }

  // Strong correlations
  const strongCorrelations = correlations.filter((c) => c.strength === 'strong');
  for (const corr of strongCorrelations.slice(0, 2)) {
    insights.push(corr.description);
  }

  return insights.slice(0, 6); // Max 6 insights
}

/**
 * Generate recommendations
 */
function generateRecommendations(
  avgRatings: SessionRatings,
  dayPatterns: DayOfWeekPattern[],
  themes: ExtractedTheme[],
  correlations: CorrelationInsight[]
): string[] {
  const recommendations: string[] = [];

  // Based on ratings
  if (avgRatings.productivity < 6) {
    recommendations.push(
      'Consider breaking large tasks into smaller, focused chunks to build momentum'
    );
  }
  if (avgRatings.focus < 6) {
    recommendations.push(
      'Try time-blocking: schedule specific deep work periods with no interruptions'
    );
  }
  if (avgRatings.stress > 6) {
    recommendations.push(
      'Schedule regular breaks and consider mindfulness exercises between tasks'
    );
  }
  if (avgRatings.energy < 5) {
    recommendations.push('Review sleep habits and consider adding short walks or stretches');
  }

  // Based on day patterns
  const daysWithData = dayPatterns.filter((d) => d.sessionCount > 0 && d.avgProductivity !== null);
  if (daysWithData.length > 1) {
    const worstDay = daysWithData.reduce((worst, day) =>
      (day.avgProductivity ?? 10) < (worst.avgProductivity ?? 10) ? day : worst
    );
    if ((worstDay.avgProductivity ?? 10) < 5) {
      recommendations.push(
        `${worstDay.dayName}s tend to be less productive - consider lighter tasks or meetings on this day`
      );
    }
  }

  // Based on themes
  const hasDeadlineTheme = themes.some(
    (t) => t.theme === 'Deadlines & Pressure' && t.frequency > 2
  );
  if (hasDeadlineTheme) {
    recommendations.push(
      'Frequent deadline pressure detected - review planning and buffer time allocation'
    );
  }

  const hasBlockerTheme = themes.some(
    (t) => t.theme === 'Blockers & Frustrations' && t.frequency > 2
  );
  if (hasBlockerTheme) {
    recommendations.push(
      'Multiple blockers noted - consider a weekly blocker review to proactively address impediments'
    );
  }

  // Based on correlations
  const positiveTagCorr = correlations.find(
    (c) => c.factorType === 'tag' && c.correlation === 'positive' && c.strength !== 'weak'
  );
  if (positiveTagCorr) {
    recommendations.push(
      `Work involving ${positiveTagCorr.factor} boosts your productivity - consider prioritizing similar tasks`
    );
  }

  return recommendations.slice(0, 5); // Max 5 recommendations
}

// ============================================================================
// MAIN SERVICE
// ============================================================================

export class WeeklyAnalyticsService {
  /**
   * Generate complete weekly analytics
   */
  static async generateWeeklyAnalytics(weeksAgo: number = 0): Promise<WeeklyAnalytics> {
    log.info('Generating weekly analytics', { weeksAgo });

    // Get date ranges
    const { start: periodStart, end: periodEnd } = getWeekDateRange(weeksAgo);
    const { start: lastWeekStart, end: lastWeekEnd } = getWeekDateRange(weeksAgo + 1);
    const periodLabel = formatDateRange(periodStart, periodEnd);

    // Get debriefs for the period
    const debriefs = YourTempoStorageService.getDebriefsByDateRange(periodStart, periodEnd);
    log.debug('Found debriefs', { count: debriefs.length, periodStart, periodEnd });

    // Calculate all analytics
    const averageRatings = calculateAverageRatings(debriefs);
    const dayOfWeekPatterns = analyzeDayOfWeekPatterns(debriefs);
    const ratingTrends = analyzeRatingTrends(debriefs);
    const topWords = extractWordFrequencies(debriefs);
    const themes = extractThemes(debriefs);
    const correlations = detectCorrelations(debriefs);
    const weekComparisons = await generateWeekComparisons(debriefs, lastWeekStart, lastWeekEnd);

    // Get task/focus stats from accomplishments
    let totalFocusMinutes = 0;
    let totalTasksCompleted = 0;
    try {
      const summary = await AccomplishmentsService.getAccomplishmentSummary(
        periodStart,
        periodEnd,
        'weekly'
      );
      totalFocusMinutes = summary.focusMinutes;
      totalTasksCompleted = summary.taskCount;
    } catch {
      log.warn('Could not fetch accomplishment summary');
    }

    // Generate insights and recommendations
    const keyInsights = generateKeyInsights(
      debriefs,
      averageRatings,
      dayOfWeekPatterns,
      ratingTrends,
      themes,
      correlations
    );
    const recommendations = generateRecommendations(
      averageRatings,
      dayOfWeekPatterns,
      themes,
      correlations
    );

    // Generate executive summary (rule-based for now)
    // TODO: Add AI-enhanced summary option
    const executiveSummary = generateRuleBasedSummary(
      debriefs,
      averageRatings,
      themes,
      correlations,
      weekComparisons
    );

    const analytics: WeeklyAnalytics = {
      periodStart,
      periodEnd,
      periodLabel,
      sessionCount: debriefs.length,
      debriefCount: debriefs.length,
      totalFocusMinutes,
      totalTasksCompleted,
      averageRatings,
      dayOfWeekPatterns,
      ratingTrends,
      correlations,
      topWords,
      themes,
      weekComparisons,
      executiveSummary,
      keyInsights,
      recommendations,
      aiEnhanced: false, // TODO: Implement AI enhancement
      generatedAt: new Date().toISOString(),
    };

    log.info('Weekly analytics generated', {
      period: periodLabel,
      sessions: debriefs.length,
      insights: keyInsights.length,
      themes: themes.length,
    });

    return analytics;
  }

  /**
   * Generate analytics for a custom date range
   */
  static async generateAnalyticsForRange(
    periodStart: string,
    periodEnd: string
  ): Promise<WeeklyAnalytics> {
    log.info('Generating analytics for custom range', { periodStart, periodEnd });

    const periodLabel = formatDateRange(periodStart, periodEnd);
    const debriefs = YourTempoStorageService.getDebriefsByDateRange(periodStart, periodEnd);

    // Use same analysis functions
    const averageRatings = calculateAverageRatings(debriefs);
    const dayOfWeekPatterns = analyzeDayOfWeekPatterns(debriefs);
    const ratingTrends = analyzeRatingTrends(debriefs);
    const topWords = extractWordFrequencies(debriefs);
    const themes = extractThemes(debriefs);
    const correlations = detectCorrelations(debriefs);

    // No week comparison for custom range
    const weekComparisons: WeekComparison[] = [];

    let totalFocusMinutes = 0;
    let totalTasksCompleted = 0;
    try {
      const summary = await AccomplishmentsService.getAccomplishmentSummary(
        periodStart,
        periodEnd,
        'custom'
      );
      totalFocusMinutes = summary.focusMinutes;
      totalTasksCompleted = summary.taskCount;
    } catch {
      log.warn('Could not fetch accomplishment summary');
    }

    const keyInsights = generateKeyInsights(
      debriefs,
      averageRatings,
      dayOfWeekPatterns,
      ratingTrends,
      themes,
      correlations
    );
    const recommendations = generateRecommendations(
      averageRatings,
      dayOfWeekPatterns,
      themes,
      correlations
    );
    const executiveSummary = generateRuleBasedSummary(
      debriefs,
      averageRatings,
      themes,
      correlations,
      weekComparisons
    );

    return {
      periodStart,
      periodEnd,
      periodLabel,
      sessionCount: debriefs.length,
      debriefCount: debriefs.length,
      totalFocusMinutes,
      totalTasksCompleted,
      averageRatings,
      dayOfWeekPatterns,
      ratingTrends,
      correlations,
      topWords,
      themes,
      weekComparisons,
      executiveSummary,
      keyInsights,
      recommendations,
      aiEnhanced: false,
      generatedAt: new Date().toISOString(),
    };
  }
}

export default WeeklyAnalyticsService;
