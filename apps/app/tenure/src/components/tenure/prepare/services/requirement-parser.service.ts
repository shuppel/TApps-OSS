/**
 * Requirement Parser Service — Sentence-level semantic parsing (local-first, no AI)
 *
 * Segments JD requirement bullets, extracts action verbs + object phrases via
 * taco-text WASM POS tagging, generates template-based "What It Means" guidance,
 * and scores resume keyword overlap.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { posTag, extractPhrases } from '@/lib/wasm/text';
import { logger } from '@shared/auth'

const log = logger.create('ReqParser');

export interface ParsedRequirement {
  id: string;
  rawText: string;
  section: 'must-have' | 'should-have';
  verb: string;
  objects: string[];
  impliedSkills: string[];
  guidance: string;
  resumeMatchScore: number;
  resumeMatchEvidence: string[];
  resumeGapSkills: string[];
  actionBadge: 'strong-match' | 'partial-match' | 'missing';
}

// ---------------------------------------------------------------------------
// Verb taxonomy: stem → { category → template }
// ---------------------------------------------------------------------------

const VERB_TEMPLATES: Record<string, Record<string, string>> = {
  create: {
    materials: 'Show experience creating **{objects}**',
    default: 'Show experience creating **{objects}**',
  },
  develop: {
    materials: 'Show experience developing **{objects}**',
    strategies: 'Demonstrate **strategic development** of **{objects}**',
    default: 'Show experience developing **{objects}**',
  },
  build: {
    materials: 'Show experience building **{objects}**',
    default: 'Show experience building **{objects}**',
  },
  lead: {
    teams: 'Demonstrate **leadership** of **{objects}**',
    initiatives: 'Show **end-to-end leadership** driving **{objects}**',
    default: 'Demonstrate **leadership** of **{objects}**',
  },
  drive: {
    initiatives: 'Show **ownership** driving **{objects}**',
    strategies: 'Show **strategic execution** of **{objects}**',
    default: 'Demonstrate **ownership** driving **{objects}**',
  },
  own: {
    initiatives: 'Show **end-to-end ownership** of **{objects}**',
    default: 'Demonstrate **ownership** of **{objects}**',
  },
  partner: {
    teams: 'Show **cross-functional collaboration** with **{objects}**',
    default: 'Show **partnership** with **{objects}**',
  },
  collaborate: {
    teams: 'Show **cross-functional collaboration** with **{objects}**',
    default: 'Demonstrate **collaboration** with **{objects}**',
  },
  define: {
    strategies: 'Show **strategic definition** of **{objects}**',
    default: 'Show experience defining **{objects}**',
  },
  execute: {
    strategies: 'Show **execution** of **{objects}**',
    initiatives: 'Demonstrate **execution** of **{objects}**',
    default: 'Show experience executing **{objects}**',
  },
  shape: {
    strategies: 'Show **strategic shaping** of **{objects}**',
    default: 'Demonstrate shaping **{objects}**',
  },
  manage: {
    teams: 'Show **management** of **{objects}**',
    initiatives: 'Show **project management** of **{objects}**',
    default: 'Demonstrate **management** of **{objects}**',
  },
  analyze: {
    data: 'Show **analytical ability** with **{objects}**',
    default: 'Demonstrate **analysis** of **{objects}**',
  },
  distill: {
    data: 'Show ability to **synthesize** **{objects}** into clear insights',
    default: 'Demonstrate **synthesis** of **{objects}**',
  },
  synthesize: {
    data: 'Show ability to **synthesize** **{objects}** into clear insights',
    default: 'Demonstrate **synthesis** of **{objects}**',
  },
  identify: {
    opportunities: 'Show **proactive identification** of **{objects}**',
    default: 'Demonstrate **identification** of **{objects}**',
  },
  address: {
    gaps: 'Show **problem-solving** by addressing **{objects}**',
    default: 'Demonstrate addressing **{objects}**',
  },
  demonstrate: { default: 'Demonstrate **{objects}**' },
  show: { default: 'Show **{objects}**' },
  prove: { default: 'Show **proven track record** of **{objects}**' },
  track: { default: 'Show **track record** of **{objects}**' },
  history: { default: 'Show **history** of **{objects}**' },
  experience: { default: 'Show **experience** with **{objects}**' },
  proven: { default: 'Show **proven ability** with **{objects}**' },
  strong: { default: 'Demonstrate **strong {objects}**' },
  ability: { default: 'Show **ability** to **{objects}**' },
};

// ---------------------------------------------------------------------------
// Object category detection — keyword matching on noun phrases
// ---------------------------------------------------------------------------

const OBJECT_CATEGORIES: { category: string; keywords: string[] }[] = [
  {
    category: 'materials',
    keywords: [
      'material',
      'collateral',
      'deck',
      'asset',
      'presentation',
      'pitch',
      'case study',
      'one-pager',
      'datasheet',
      'playbook',
    ],
  },
  {
    category: 'strategies',
    keywords: [
      'strategy',
      'positioning',
      'messaging',
      'go-to-market',
      'gtm',
      'plan',
      'roadmap',
      'launch strategy',
      'market entry',
    ],
  },
  {
    category: 'teams',
    keywords: [
      'team',
      'stakeholder',
      'cross-functional',
      'partner',
      'collaborator',
      'audience',
      'executive',
      'audience',
      'buyer',
    ],
  },
  {
    category: 'data',
    keywords: [
      'data',
      'analytics',
      'metric',
      'segmentation',
      'insight',
      'research',
      'forecast',
      'prediction',
      'signal',
    ],
  },
  {
    category: 'products',
    keywords: ['product', 'launch', 'offering', 'feature', 'solution', 'platform', 'service'],
  },
  {
    category: 'initiatives',
    keywords: ['initiative', 'program', 'project', 'campaign', 'effort', 'workstream', 'endeavor'],
  },
  {
    category: 'processes',
    keywords: ['process', 'workflow', 'procedure', 'operation', 'pipeline', 'funnel'],
  },
  {
    category: 'market',
    keywords: ['market', 'customer', 'lender', 'borrower', 'competitive', 'industry', 'segment'],
  },
  {
    category: 'opportunities',
    keywords: ['opportunity', 'growth', 'expansion', 'scale', 'improvement', 'efficiency'],
  },
  { category: 'gaps', keywords: ['gap', 'problem', 'issue', 'risk', 'challenge', 'blocker'] },
];

function detectObjectCategory(phrases: string[]): string {
  for (const { category, keywords } of OBJECT_CATEGORIES) {
    for (const phrase of phrases) {
      const p = phrase.toLowerCase();
      if (keywords.some((k) => p.includes(k))) return category;
    }
  }
  return 'default';
}

function stemVerb(verb: string): string {
  const s = verb.toLowerCase().trim();
  // Common verb normalizations
  const map: Record<string, string> = {
    creating: 'create',
    developing: 'develop',
    building: 'build',
    leading: 'lead',
    driving: 'drive',
    owning: 'own',
    partnering: 'partner',
    collaborating: 'collaborate',
    defining: 'define',
    executing: 'execute',
    shaping: 'shape',
    managing: 'manage',
    analyzing: 'analyze',
    distilling: 'distill',
    synthesizing: 'synthesize',
    identifying: 'identify',
    addressing: 'address',
    demonstrating: 'demonstrate',
    showing: 'show',
    proving: 'prove',
    tracking: 'track',
  };
  return map[s] || s;
}

function generateGuidance(verb: string, objects: string[]): string {
  const stem = stemVerb(verb);
  const category = detectObjectCategory(objects);
  const tmpl = VERB_TEMPLATES[stem]?.[category] || VERB_TEMPLATES[stem]?.default;
  if (!tmpl) {
    const objList = objects.slice(0, 3).join(', ');
    return `Show **${stem}** ability with **${objList || 'this requirement'}**`;
  }
  return tmpl.replace('{objects}', objects.slice(0, 3).join(', '));
}

// ---------------------------------------------------------------------------
// Sentence segmentation — extract requirement bullets from JD sections
// ---------------------------------------------------------------------------

const HIGH_SECTION_RE =
  /\b(requirements?|qualifications?|required skills?|must have|key requirements|minimum qualifications|basic qualifications)\b/i;
const MED_SECTION_RE =
  /\b(preferred|nice to have|bonus|desired|optional|ideal|plus|preferred qualifications)\b/i;
const NON_REQ_SECTION_RE =
  /\b(about\s+(us|the\s+role|the\s+company|the\s+team|upstart|rula)|our\s+(mission|vision|values|team|culture|story|commitment)|who\s+we\s+are|company\s+overview|benefits?|perks?|compensation|salary|location|equal\s+opportunity|what\s+you('|')ll\s+love|travel\s+requirements|time\s+zone|health\s+(insurance|benefits)|dental|vision|401k|equity|pto|paid\s+time\s+off)\b/i;
const BULLET_RE = /^[-•*\s\d]+[.)]?\s+/;

function splitRequirementSentences(
  text: string
): { text: string; section: 'must-have' | 'should-have' }[] {
  const lines = text.split('\n');
  const sentences: { text: string; section: 'must-have' | 'should-have' }[] = [];
  let currentSection: 'must-have' | 'should-have' = 'must-have';
  let inRequirementsSection = false;

  for (const line of lines) {
    const t = line.trim();
    if (!t || t.length < 3) continue;

    const lower = t.toLowerCase();

    // Detect section headers — check MED (preferred/nice-to-have) BEFORE HIGH
    if (MED_SECTION_RE.test(lower) && t.length < 80) {
      currentSection = 'should-have';
      inRequirementsSection = true;
      continue;
    }
    if (HIGH_SECTION_RE.test(lower) && t.length < 80) {
      currentSection = 'must-have';
      inRequirementsSection = true;
      continue;
    }

    // Skip non-requirement sections (benefits, about, etc.)
    if (NON_REQ_SECTION_RE.test(lower) && t.length < 80) {
      inRequirementsSection = false;
      continue;
    }

    if (!inRequirementsSection) continue;

    // Skip long non-bullet paragraphs that are likely role descriptions
    if (t.length > 200 && !BULLET_RE.test(t)) continue;

    // Split long lines by semicolons
    const segments = t.split(/;\s+/);
    for (const seg of segments) {
      const clean = seg
        .replace(/^[-•*\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (clean.length < 12) continue;
      // Skip if it looks like a header or URL
      if (/^https?:\/\//.test(clean)) continue;
      if (/^[A-Z][a-z]+\s+[A-Z][a-z]+:$/.test(clean)) continue;
      sentences.push({ text: clean, section: currentSection });
    }
  }

  return sentences;
}

// Noise words for simple sentence keyword extraction
const SENTENCE_NOISE = new Set([
  'the',
  'and',
  'with',
  'for',
  'from',
  'that',
  'this',
  'have',
  'will',
  'should',
  'could',
  'would',
  'they',
  'their',
  'them',
  'there',
  'where',
  'when',
  'what',
  'how',
  'why',
  'who',
  'which',
  'while',
  'because',
  'although',
  'through',
  'during',
  'before',
  'after',
  'above',
  'below',
  'between',
  'under',
  'over',
  'into',
  'onto',
  'upon',
  'within',
  'without',
  'across',
  'around',
  'toward',
  'towards',
  'against',
  'among',
  'along',
  'about',
  'after',
  'again',
  'all',
  'almost',
  'also',
  'always',
  'among',
  'amount',
  'an',
  'another',
  'any',
  'anyone',
  'anything',
  'are',
  'as',
  'at',
  'back',
  'be',
  'became',
  'become',
  'becomes',
  'becoming',
  'been',
  'behind',
  'being',
  'beside',
  'besides',
  'beyond',
  'both',
  'but',
  'by',
  'can',
  'cannot',
  'did',
  'do',
  'does',
  'doing',
  'done',
  'down',
  'each',
  'either',
  'else',
  'enough',
  'even',
  'ever',
  'every',
  'everyone',
  'everything',
  'everywhere',
  'except',
  'few',
  'further',
  'get',
  'gets',
  'getting',
  'got',
  'gotten',
  'had',
  'has',
  'having',
  'he',
  'her',
  'here',
  'hers',
  'herself',
  'him',
  'himself',
  'his',
  'however',
  'i',
  'if',
  'in',
  'is',
  'it',
  'its',
  'itself',
  'keep',
  'keeps',
  'kept',
  'last',
  'least',
  'less',
  'let',
  'lets',
  'like',
  'likely',
  'made',
  'make',
  'makes',
  'making',
  'many',
  'may',
  'me',
  'might',
  'mine',
  'more',
  'most',
  'mostly',
  'much',
  'must',
  'my',
  'myself',
  'near',
  'nearly',
  'need',
  'needed',
  'needing',
  'needs',
  'neither',
  'never',
  'no',
  'nobody',
  'none',
  'noone',
  'nor',
  'not',
  'nothing',
  'now',
  'nowhere',
  'of',
  'off',
  'often',
  'oh',
  'ok',
  'okay',
  'old',
  'on',
  'once',
  'one',
  'only',
  'onto',
  'or',
  'other',
  'others',
  'our',
  'ours',
  'ourselves',
  'out',
  'outside',
  'part',
  'parts',
  'per',
  'perhaps',
  'place',
  'places',
  'please',
  'put',
  'puts',
  'quite',
  'rather',
  're',
  'really',
  'right',
  'said',
  'same',
  'saw',
  'say',
  'says',
  'second',
  'seconds',
  'see',
  'seem',
  'seemed',
  'seeming',
  'seems',
  'sees',
  'several',
  'shall',
  'she',
  'show',
  'showed',
  'showing',
  'shows',
  'side',
  'sides',
  'since',
  'small',
  'smaller',
  'smallest',
  'so',
  'some',
  'somebody',
  'someone',
  'something',
  'somewhere',
  'state',
  'states',
  'still',
  'such',
  'sure',
  'take',
  'taken',
  'taking',
  'than',
  'then',
  'therefore',
  'these',
  'thing',
  'things',
  'think',
  'thinks',
  'those',
  'though',
  'thought',
  'thoughts',
  'three',
  'thus',
  'to',
  'together',
  'too',
  'took',
  'turn',
  'turned',
  'turning',
  'turns',
  'two',
  'until',
  'up',
  'upon',
  'us',
  'use',
  'used',
  'uses',
  'using',
  'very',
  'want',
  'wanted',
  'wanting',
  'wants',
  'was',
  'way',
  'ways',
  'we',
  'well',
  'wells',
  'went',
  'were',
  'whether',
  'whom',
  'whose',
  'whole',
  'work',
  'worked',
  'working',
  'works',
  'year',
  'years',
  'yet',
  'you',
  'young',
  'younger',
  'youngest',
  'your',
  'yours',
  'yourself',
  'yourselves',
]);

function extractSentenceKeywords(sentence: string): string[] {
  const words = sentence.match(/\b[a-zA-Z][a-zA-Z0-9+\-.]{2,}\b/g) || [];
  const keywords: string[] = [];
  for (const w of words) {
    const t = w.toLowerCase();
    if (t.length < 4) continue;
    if (SENTENCE_NOISE.has(t)) continue;
    keywords.push(t);
  }
  return [...new Set(keywords)];
}

const COPULA_VERBS = new Set([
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
  'do',
  'does',
  'did',
  'will',
  'would',
  'shall',
  'should',
  'may',
  'might',
  'can',
  'could',
  'must',
]);

// ---------------------------------------------------------------------------
// Core parser — WASM-powered
// ---------------------------------------------------------------------------

export async function parseRequirements(
  jobDescription: string,
  resumeKeywords: { skills: string[]; tools: string[] }
): Promise<ParsedRequirement[]> {
  const sentences = splitRequirementSentences(jobDescription);
  if (sentences.length === 0) {
    log.debug('No requirement sentences found');
    return [];
  }

  const results: ParsedRequirement[] = [];

  for (const { text: sentence, section } of sentences) {
    try {
      // POS tagging to find the action verb
      const tags = await posTag(sentence);
      const verbs = tags.filter((t) => t.tag === 'Verb').map((t) => t.text.toLowerCase());
      const verb = verbs.find((v) => !COPULA_VERBS.has(v)) || '';

      // Phrase extraction for noun objects
      const phrases = await extractPhrases(sentence);
      const objects = phrases
        .filter((p) => p.pattern === 'NounPhrase' || p.pattern === 'ProperNounSequence')
        .map((p) => p.text)
        .filter((t) => t.length > 3 && t.length < 40)
        .slice(0, 5);

      // Implied skills — simple keyword extraction
      const impliedSkills = extractSentenceKeywords(sentence).slice(0, 8);

      // Generate guidance
      const guidance = generateGuidance(
        verb,
        objects.length > 0 ? objects : impliedSkills.slice(0, 3)
      );

      // Resume match scoring
      const allResumeKw = [...resumeKeywords.skills, ...resumeKeywords.tools].map((k) =>
        k.toLowerCase()
      );
      const matched: string[] = [];
      const gaps: string[] = [];
      for (const kw of impliedSkills) {
        const found = allResumeKw.some((r) => r.includes(kw) || kw.includes(r));
        if (found) matched.push(kw);
        else gaps.push(kw);
      }
      const score =
        impliedSkills.length > 0 ? Math.round((matched.length / impliedSkills.length) * 100) : 0;

      let badge: ParsedRequirement['actionBadge'] = 'missing';
      if (score >= 70) badge = 'strong-match';
      else if (score >= 30) badge = 'partial-match';

      // Stable ID from sentence text
      const id = hashString(sentence);

      results.push({
        id,
        rawText: sentence,
        section,
        verb,
        objects: objects.length > 0 ? objects : [verb],
        impliedSkills,
        guidance,
        resumeMatchScore: score,
        resumeMatchEvidence: matched,
        resumeGapSkills: gaps,
        actionBadge: badge,
      });
    } catch (err) {
      log.warn('Failed to parse requirement sentence', { sentence: sentence.slice(0, 60), err });
    }
  }

  log.debug('Parsed requirements', {
    count: results.length,
    must: results.filter((r) => r.section === 'must-have').length,
  });
  return results;
}

// Simple synchronous string hash for stable IDs — works in browser and Node/Vitest
function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) & 0xffffffff;
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
