/**
 * Break Suggestions Content Library
 *
 * Curated suggestions for short and long breaks organized by wellness category.
 * Designed for passive consumption - zero interaction, zen-like display.
 *
 * Categories:
 * - movement: Physical stretching, posture, walking
 * - hydration: Water intake, nutrition awareness
 * - eyes: Eye strain relief, 20-20-20 rule
 * - mindfulness: Breathing, grounding, body awareness
 * - interleaving: Cognitive refresh, context switching for retention
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export type BreakCategory = 'movement' | 'hydration' | 'eyes' | 'mindfulness' | 'interleaving';

export type BreakDurationType = 'short' | 'long' | 'both';

export interface BreakSuggestion {
  /** Unique identifier for deduplication within a session */
  id: string;
  /** Wellness category */
  category: BreakCategory;
  /** Which break duration this applies to */
  duration: BreakDurationType;
  /** Main suggestion text - displayed prominently */
  text: string;
  /** Optional gentle elaboration - displayed below in muted text */
  subtext?: string;
}

/** Human-readable labels for each category */
export const BREAK_CATEGORY_LABELS: Record<BreakCategory, string> = {
  movement: 'Movement',
  hydration: 'Hydration',
  eyes: 'Eye Care',
  mindfulness: 'Mindfulness',
  interleaving: 'Mental Reset',
};

/**
 * All break suggestions, organized for passive consumption.
 * Text is written in a calm, directive tone - not preachy, not demanding.
 */
export const BREAK_SUGGESTIONS: BreakSuggestion[] = [
  // ===========================================================================
  // MOVEMENT
  // ===========================================================================

  // Short break movement
  {
    id: 'mv-01',
    category: 'movement',
    duration: 'short',
    text: 'Stand up. Roll your shoulders back slowly.',
    subtext: 'Three circles forward, three circles back.',
  },
  {
    id: 'mv-02',
    category: 'movement',
    duration: 'short',
    text: 'Stretch your arms overhead. Reach for the ceiling.',
    subtext: 'Hold for ten seconds. Breathe into the stretch.',
  },
  {
    id: 'mv-03',
    category: 'movement',
    duration: 'short',
    text: 'Tilt your head gently to each side.',
    subtext: 'Your neck carries the weight of your focus. Give it relief.',
  },
  {
    id: 'mv-04',
    category: 'movement',
    duration: 'short',
    text: 'Stand and shake out your hands and wrists.',
    subtext: 'Let the tension from typing dissolve.',
  },
  {
    id: 'mv-05',
    category: 'movement',
    duration: 'short',
    text: 'Press your palms together in front of your chest.',
    subtext: 'Hold for ten seconds. Release slowly.',
  },
  {
    id: 'mv-06',
    category: 'movement',
    duration: 'short',
    text: 'Place your hands behind your back. Open your chest.',
    subtext: 'Counteract the forward hunch of screen work.',
  },

  // Long break movement
  {
    id: 'mv-07',
    category: 'movement',
    duration: 'long',
    text: 'Take a slow walk. Feel your feet on the ground.',
    subtext: 'Even a few minutes of walking resets your body and mind.',
  },
  {
    id: 'mv-08',
    category: 'movement',
    duration: 'long',
    text: 'Do a full body stretch. Start from your toes, work up.',
    subtext: 'Calves, quads, hips, spine, shoulders, neck. Take your time.',
  },
  {
    id: 'mv-09',
    category: 'movement',
    duration: 'long',
    text: 'Step outside if you can. Fresh air changes everything.',
    subtext: 'Even standing by an open window counts.',
  },
  {
    id: 'mv-10',
    category: 'movement',
    duration: 'long',
    text: 'Walk up and down a flight of stairs slowly.',
    subtext: 'Light movement pumps blood to your brain.',
  },
  {
    id: 'mv-11',
    category: 'movement',
    duration: 'long',
    text: 'Do five slow squats. Keep your back straight.',
    subtext: 'Your legs power your posture all day. Engage them.',
  },

  // Both
  {
    id: 'mv-12',
    category: 'movement',
    duration: 'both',
    text: 'Rotate your ankles in slow circles.',
    subtext: 'Small movements keep circulation flowing.',
  },

  // ===========================================================================
  // HYDRATION
  // ===========================================================================

  // Short break hydration
  {
    id: 'hy-01',
    category: 'hydration',
    duration: 'short',
    text: 'Take a slow sip of water.',
    subtext: 'Dehydration quietly erodes your focus before you notice.',
  },
  {
    id: 'hy-02',
    category: 'hydration',
    duration: 'short',
    text: 'Is your water glass within reach?',
    subtext: 'If not, now is a good time to refill it.',
  },
  {
    id: 'hy-03',
    category: 'hydration',
    duration: 'short',
    text: 'Drink water. Your brain is 75% water.',
    subtext: 'Even mild dehydration reduces cognitive performance.',
  },
  {
    id: 'hy-04',
    category: 'hydration',
    duration: 'short',
    text: 'A glass of water now pays dividends in the next focus block.',
  },

  // Long break hydration
  {
    id: 'hy-05',
    category: 'hydration',
    duration: 'long',
    text: 'Refill your water. Consider a light snack.',
    subtext: 'Nuts, fruit, or something with protein sustains focus longer.',
  },
  {
    id: 'hy-06',
    category: 'hydration',
    duration: 'long',
    text: 'How much water have you had today?',
    subtext: 'Most people are chronically under-hydrated during deep work.',
  },
  {
    id: 'hy-07',
    category: 'hydration',
    duration: 'long',
    text: 'Make a cup of tea. The ritual itself is restorative.',
    subtext: 'Green tea pairs well with focus. The L-theanine helps.',
  },

  // ===========================================================================
  // EYE CARE
  // ===========================================================================

  // Short break eyes
  {
    id: 'ey-01',
    category: 'eyes',
    duration: 'short',
    text: 'Look at something 20 feet away for 20 seconds.',
    subtext: 'The 20-20-20 rule. Your eye muscles need distance to relax.',
  },
  {
    id: 'ey-02',
    category: 'eyes',
    duration: 'short',
    text: 'Close your eyes. Rest them in darkness.',
    subtext: 'Screens emit light your eyes were never designed to process all day.',
  },
  {
    id: 'ey-03',
    category: 'eyes',
    duration: 'short',
    text: 'Blink slowly ten times.',
    subtext: 'You blink 66% less when staring at a screen.',
  },
  {
    id: 'ey-04',
    category: 'eyes',
    duration: 'short',
    text: 'Cup your palms over your closed eyes.',
    subtext: 'The warmth and darkness soothes fatigued eye muscles.',
  },
  {
    id: 'ey-05',
    category: 'eyes',
    duration: 'short',
    text: 'Focus on a distant object, then something close. Repeat.',
    subtext: 'This exercises the focusing muscles in your eyes.',
  },

  // Long break eyes
  {
    id: 'ey-06',
    category: 'eyes',
    duration: 'long',
    text: 'Step away from all screens. Let your eyes rest fully.',
    subtext: 'Even a phone screen keeps your ciliary muscles contracted.',
  },
  {
    id: 'ey-07',
    category: 'eyes',
    duration: 'long',
    text: 'Look out a window. Let your gaze soften and wander.',
    subtext: 'Natural light and distance reset your visual system.',
  },

  // ===========================================================================
  // MINDFULNESS
  // ===========================================================================

  // Short break mindfulness
  {
    id: 'mf-01',
    category: 'mindfulness',
    duration: 'short',
    text: 'Three slow breaths. In through your nose, out through your mouth.',
    subtext: 'Let each exhale be longer than the inhale.',
  },
  {
    id: 'mf-02',
    category: 'mindfulness',
    duration: 'short',
    text: 'Unclench your jaw. Drop your shoulders.',
    subtext: "You hold tension in places you don't notice.",
  },
  {
    id: 'mf-03',
    category: 'mindfulness',
    duration: 'short',
    text: 'Feel your feet on the floor.',
    subtext: 'Grounding your body anchors your mind.',
  },
  {
    id: 'mf-04',
    category: 'mindfulness',
    duration: 'short',
    text: "Notice the sounds around you. Don't label them.",
    subtext: 'Just listen. Observation without judgment is meditation.',
  },
  {
    id: 'mf-05',
    category: 'mindfulness',
    duration: 'short',
    text: 'Scan your body from head to toe. Where are you holding tension?',
    subtext: 'Acknowledge it. Breathe into it. Let it soften.',
  },

  // Long break mindfulness
  {
    id: 'mf-06',
    category: 'mindfulness',
    duration: 'long',
    text: 'Notice five things you can see around you right now.',
    subtext: 'The 5-4-3-2-1 grounding technique. Five things seen, four touched, three heard.',
  },
  {
    id: 'mf-07',
    category: 'mindfulness',
    duration: 'long',
    text: 'Sit comfortably. Close your eyes. Just breathe.',
    subtext: 'No technique needed. Your body knows how to rest when you let it.',
  },
  {
    id: 'mf-08',
    category: 'mindfulness',
    duration: 'long',
    text: "Think of one thing you're grateful for today.",
    subtext: 'Gratitude shifts your nervous system from stress to recovery.',
  },
  {
    id: 'mf-09',
    category: 'mindfulness',
    duration: 'long',
    text: 'Place one hand on your chest. Feel your heartbeat.',
    subtext: "You are alive and doing meaningful work. That's enough.",
  },

  // ===========================================================================
  // INTERLEAVING (Cognitive Refresh)
  // ===========================================================================

  // Short break interleaving
  {
    id: 'il-01',
    category: 'interleaving',
    duration: 'short',
    text: 'Let your mind wander to something completely unrelated.',
    subtext: 'Diffuse thinking is when your brain makes unexpected connections.',
  },
  {
    id: 'il-02',
    category: 'interleaving',
    duration: 'short',
    text: 'Think about a hobby or interest outside of work.',
    subtext: 'Context switching during breaks improves retention of what you just worked on.',
  },
  {
    id: 'il-03',
    category: 'interleaving',
    duration: 'short',
    text: 'Recall something you learned recently in a different domain.',
    subtext: 'Interleaving strengthens memory pathways across all topics.',
  },
  {
    id: 'il-04',
    category: 'interleaving',
    duration: 'short',
    text: 'Your subconscious is still processing what you just worked on.',
    subtext: "Trust the background thread. It's more powerful than you think.",
  },

  // Long break interleaving
  {
    id: 'il-05',
    category: 'interleaving',
    duration: 'long',
    text: 'Read a page of something unrelated to your current work.',
    subtext: 'A book, an article, anything that shifts your cognitive context.',
  },
  {
    id: 'il-06',
    category: 'interleaving',
    duration: 'long',
    text: 'Think about a problem from a different project or area of your life.',
    subtext: 'Research shows interleaving different subjects strengthens all of them.',
  },
  {
    id: 'il-07',
    category: 'interleaving',
    duration: 'long',
    text: "Sketch something. It doesn't have to be good.",
    subtext: 'Engaging a different mode of thinking refreshes your analytical mind.',
  },
  {
    id: 'il-08',
    category: 'interleaving',
    duration: 'long',
    text: 'Listen to a minute of music that has no words.',
    subtext: 'Instrumental music engages spatial reasoning, not language processing.',
  },
  {
    id: 'il-09',
    category: 'interleaving',
    duration: 'long',
    text: "What's something you've been curious about but haven't explored?",
    subtext: 'Curiosity during breaks feeds creativity during focus.',
  },
];

/**
 * Get suggestions filtered by break type and optionally by categories.
 *
 * @param breakType - 'short' or 'long'
 * @param enabledCategories - Optional set of enabled categories (all if omitted)
 * @returns Filtered suggestions
 */
export function getSuggestionsForBreak(
  breakType: 'short' | 'long',
  enabledCategories?: Set<BreakCategory>
): BreakSuggestion[] {
  return BREAK_SUGGESTIONS.filter((s) => {
    const matchesDuration = s.duration === breakType || s.duration === 'both';
    const matchesCategory = !enabledCategories || enabledCategories.has(s.category);
    return matchesDuration && matchesCategory;
  });
}
