/**
 * Voice Routing Service
 *
 * AI-powered service that analyzes voice transcripts and routes them to
 * the appropriate journal section in debriefs. This is a PREMIUM feature
 * requiring Tempo Extras subscription.
 *
 * Features:
 * - Analyzes transcript content to determine appropriate section
 * - Supports multiple routing strategies (AI, keyword-based, manual)
 * - Extracts tags and mentions from transcripts
 * - Handles multi-section content (splits if appropriate)
 *
 * Routing Logic:
 * - learnings: "I learned...", "Today I discovered...", "New insight..."
 * - painPoints: "Struggled with...", "Difficult...", "Hard to..."
 * - wins: "Accomplished...", "Successfully...", "Great progress..."
 * - blockers: "Blocked by...", "Waiting on...", "Can't proceed..."
 * - gratitude: "Thankful for...", "Appreciate...", "Grateful..."
 * - nextSteps: "Tomorrow I'll...", "Next I need to...", "Plan to..."
 * - freeform: Default when no clear category
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { canUseTempoAI } from '@shared/auth';
import { ApiConfigService } from '../../services/api-config.service';
import type { JournalSectionType } from '../types';
import { extractTags, extractMentions } from '../utils/extraction';

const log = logger.create('VoiceRouting');

// ============================================================================
// TYPES
// ============================================================================

export interface VoiceRoutingResult {
  /** Detected section type for the transcript */
  section: JournalSectionType;
  /** Confidence score (0-1) */
  confidence: number;
  /** Cleaned transcript text */
  text: string;
  /** Extracted tags from transcript */
  tags: string[];
  /** Extracted mentions from transcript */
  mentions: Array<{ id: string; name: string; type: string }>;
  /** Whether AI was used for routing */
  usedAI: boolean;
  /** Routing method used */
  method: 'ai' | 'keyword' | 'default';
}

export interface VoiceRoutingOptions {
  /** Preferred section (skip routing if provided) */
  preferredSection?: JournalSectionType;
  /** Enable AI routing (requires premium) */
  useAI?: boolean;
  /** Context about the session for better routing */
  sessionContext?: {
    completedTasks?: number;
    totalTasks?: number;
    focusMinutes?: number;
  };
}

export interface AIRoutingResponse {
  section: JournalSectionType;
  confidence: number;
  reasoning?: string;
}

// ============================================================================
// KEYWORD PATTERNS
// ============================================================================

/**
 * Keyword patterns for fallback routing when AI is unavailable
 * Each section has associated phrases/keywords that indicate content type
 */
const SECTION_PATTERNS: Record<JournalSectionType, RegExp[]> = {
  learnings: [
    /\b(learn(ed|ing)?|discover(ed|ing)?|realiz(ed|ing)?|understand|insight|found out)\b/i,
    /\b(new (thing|way|approach|method|technique))\b/i,
    /\btoday i (learn|discover|realiz)/i,
    /\bi (now know|now understand)/i,
  ],
  painPoints: [
    /\b(struggl(e|ed|ing)|difficult|hard|challeng(e|ed|ing)|frustrat(ed|ing))\b/i,
    /\b(problem|issue|trouble|pain|annoy(ed|ing))\b/i,
    /\b(couldn't|can't|unable to|failed to)\b/i,
    /\b(worst part|hardest part)\b/i,
  ],
  wins: [
    /\b(accomplish(ed|ment)?|success(ful)?|achiev(ed|ement)?|complete(d)?|finish(ed)?)\b/i,
    /\b(great|awesome|excellent|perfect|amazing|fantastic)\b/i,
    /\b(proud of|happy with|excited about)\b/i,
    /\b(finally|milestone|breakthrough)\b/i,
    /\b(shipped|launched|deployed|released)\b/i,
  ],
  blockers: [
    /\b(block(ed|er|ing)?|stuck|wait(ing)?|depend(s|ency|ent)?)\b/i,
    /\b(can't proceed|can't continue|on hold)\b/i,
    /\b(need(s)? (approval|review|input|help))\b/i,
    /\b(waiting (for|on))\b/i,
  ],
  gratitude: [
    /\b(thank(s|ful)?|grateful|appreciat(e|ed|ive)?|blessed)\b/i,
    /\b(lucky|fortunate)\b/i,
    /\b(appreciate|value)\b/i,
  ],
  nextSteps: [
    /\b(tomorrow|next|plan(ning)?|will|going to|need to)\b/i,
    /\b(follow up|continue|resume)\b/i,
    /\b(agenda|priority|focus on)\b/i,
    /\b(start|begin|kick off)\b/i,
  ],
  freeform: [], // Default fallback, no specific patterns
};

/**
 * Priority order for section matching
 * More specific sections checked first
 */
const SECTION_PRIORITY: JournalSectionType[] = [
  'blockers', // Most specific - waiting/blocked
  'wins', // Achievement language
  'learnings', // Discovery language
  'painPoints', // Struggle language
  'gratitude', // Thanks language
  'nextSteps', // Future language
  'freeform', // Default
];

// ============================================================================
// SERVICE
// ============================================================================

export const VoiceRoutingService = {
  /**
   * Route a voice transcript to the appropriate journal section
   *
   * @param transcript - Raw transcript text from voice recognition
   * @param options - Routing options
   * @returns Routing result with section, confidence, and extracted data
   */
  async routeTranscript(
    transcript: string,
    options: VoiceRoutingOptions = {}
  ): Promise<VoiceRoutingResult> {
    const cleanedText = this.cleanTranscript(transcript);

    // If preferred section specified, skip routing
    if (options.preferredSection) {
      log.debug('Using preferred section', { section: options.preferredSection });
      return {
        section: options.preferredSection,
        confidence: 1.0,
        text: cleanedText,
        tags: extractTags(cleanedText).map((t) => t.name),
        mentions: extractMentions(cleanedText),
        usedAI: false,
        method: 'default',
      };
    }

    // Check if AI routing is available and requested
    const canUseAI = options.useAI !== false && this.canUseAIRouting();

    if (canUseAI) {
      try {
        const aiResult = await this.routeWithAI(cleanedText, options.sessionContext);
        return {
          section: aiResult.section,
          confidence: aiResult.confidence,
          text: cleanedText,
          tags: extractTags(cleanedText).map((t) => t.name),
          mentions: extractMentions(cleanedText),
          usedAI: true,
          method: 'ai',
        };
      } catch (error) {
        log.warn('AI routing failed, falling back to keyword matching', error);
        // Fall through to keyword matching
      }
    }

    // Fallback to keyword-based routing
    const keywordResult = this.routeWithKeywords(cleanedText);

    return {
      section: keywordResult.section,
      confidence: keywordResult.confidence,
      text: cleanedText,
      tags: extractTags(cleanedText).map((t) => t.name),
      mentions: extractMentions(cleanedText),
      usedAI: false,
      method: 'keyword',
    };
  },

  /**
   * Check if AI routing is available (premium feature)
   */
  canUseAIRouting(): boolean {
    // Check subscription status
    const tempoAIAccess = canUseTempoAI();
    if (!tempoAIAccess.allowed) {
      return false;
    }

    // Check if user has API key configured
    if (!ApiConfigService.hasApiKey()) {
      return false;
    }

    return true;
  },

  /**
   * Route using AI (Claude API)
   */
  async routeWithAI(
    transcript: string,
    sessionContext?: VoiceRoutingOptions['sessionContext']
  ): Promise<AIRoutingResponse> {
    const apiKey = ApiConfigService.getClaudeApiKey();
    if (!apiKey) {
      throw new Error('No API key configured');
    }

    const systemPrompt = `You are a productivity assistant helping categorize journal entries from work sessions.

Analyze the following transcript and determine which journal section it belongs to:
- "learnings": New knowledge, insights, discoveries, things learned
- "painPoints": Struggles, difficulties, challenges, frustrations
- "wins": Accomplishments, achievements, successes, completed work
- "blockers": Things blocking progress, dependencies, waiting on others
- "gratitude": Thanks, appreciation, positive feelings about people/things
- "nextSteps": Future plans, tomorrow's agenda, upcoming tasks
- "freeform": General thoughts that don't fit other categories

Respond with JSON only: {"section": "sectionName", "confidence": 0.0-1.0, "reasoning": "brief explanation"}`;

    const userPrompt = `Transcript: "${transcript}"${
      sessionContext
        ? `\n\nSession context: Completed ${sessionContext.completedTasks || 0}/${sessionContext.totalTasks || 0} tasks, ${sessionContext.focusMinutes || 0} minutes of focus time.`
        : ''
    }`;

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307', // Use Haiku for fast, cheap classification
          max_tokens: 150,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content?.[0]?.text;

      if (!content) {
        throw new Error('No content in API response');
      }

      // Parse JSON response
      const parsed = JSON.parse(content);

      // Validate section
      const validSections: JournalSectionType[] = [
        'learnings',
        'painPoints',
        'wins',
        'blockers',
        'gratitude',
        'nextSteps',
        'freeform',
      ];

      if (!validSections.includes(parsed.section)) {
        log.warn('AI returned invalid section, defaulting to freeform', {
          section: parsed.section,
        });
        return { section: 'freeform', confidence: 0.5 };
      }

      log.info('AI routing successful', {
        section: parsed.section,
        confidence: parsed.confidence,
        reasoning: parsed.reasoning,
      });

      return {
        section: parsed.section as JournalSectionType,
        confidence: Math.min(1, Math.max(0, parsed.confidence || 0.8)),
        reasoning: parsed.reasoning,
      };
    } catch (error) {
      log.error('AI routing request failed', error);
      throw error;
    }
  },

  /**
   * Route using keyword matching (fallback)
   */
  routeWithKeywords(transcript: string): { section: JournalSectionType; confidence: number } {
    const lowerTranscript = transcript.toLowerCase();

    for (const section of SECTION_PRIORITY) {
      const patterns = SECTION_PATTERNS[section];

      for (const pattern of patterns) {
        if (pattern.test(lowerTranscript)) {
          // More matches = higher confidence
          const matchCount = patterns.filter((p) => p.test(lowerTranscript)).length;
          const confidence = Math.min(0.9, 0.5 + matchCount * 0.1);

          log.debug('Keyword match found', { section, matchCount, confidence });

          return { section, confidence };
        }
      }
    }

    // Default to freeform with low confidence
    return { section: 'freeform', confidence: 0.3 };
  },

  /**
   * Clean and normalize transcript text
   */
  cleanTranscript(transcript: string): string {
    return (
      transcript
        // Remove excessive whitespace
        .replace(/\s+/g, ' ')
        // Trim
        .trim()
        // Capitalize first letter if lowercase
        .replace(/^[a-z]/, (c) => c.toUpperCase())
    );
  },

  /**
   * Split a long transcript into multiple section entries if appropriate
   * (For future enhancement - currently returns single entry)
   */
  splitTranscript(
    transcript: string
  ): Array<{ text: string; suggestedSection: JournalSectionType }> {
    // For now, return as single entry
    // Future: Split on sentence boundaries when content spans multiple categories
    return [{ text: transcript, suggestedSection: 'freeform' }];
  },

  /**
   * Get feature availability status
   */
  getFeatureStatus(): {
    aiRoutingAvailable: boolean;
    keywordRoutingAvailable: boolean;
    reason?: string;
  } {
    const tempoAIAccess = canUseTempoAI();
    const hasApiKey = ApiConfigService.hasApiKey();

    if (!tempoAIAccess.allowed) {
      return {
        aiRoutingAvailable: false,
        keywordRoutingAvailable: true,
        reason: tempoAIAccess.reason,
      };
    }

    if (!hasApiKey) {
      return {
        aiRoutingAvailable: false,
        keywordRoutingAvailable: true,
        reason: 'Configure your Claude API key in Settings to enable AI routing',
      };
    }

    return {
      aiRoutingAvailable: true,
      keywordRoutingAvailable: true,
    };
  },
};

export default VoiceRoutingService;
