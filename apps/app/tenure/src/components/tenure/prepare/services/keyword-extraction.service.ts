/**
 * Keyword Extraction Service v5 — Section-aware, phrase-first, quality-gated.
 * Strategy: 1) Parse JD into weighted sections 2) Extract requirements by REGEX
 * 3) Extract skills/tools from high-weight sections via WASM phrases
 * 4) Aggressive phrase quality gates 5) TF-IDF augmentation 6) Categorise.
 * NO O*NET. NO raw sentence fragments.
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  extractKeywords as wasmKeywords,
  extractPhrases,
  extractSkillPhrases,
} from '@/lib/wasm/text';
import { logger } from '@shared/auth'
import { KNOWN_TOOLS, TOOL_PATTERNS, LANGS } from './tech-tool-patterns';

const log = logger.create('KeywordExtract');

const LOCATION_WORDS = new Set([
  'united states',
  'usa',
  'us',
  'hawaii',
  'remote',
  'hybrid',
  'onsite',
  'in-person',
  'distributed',
  'north america',
  'europe',
  'asia',
  'emea',
  'apac',
  'americas',
  'global',
  'worldwide',
]);

export interface ExtractedKeywords {
  skills: string[];
  knowledge: string[];
  tools: string[];
  requirements: string[];
  mustHaves: StructuredRequirement[];
  shouldHaves: StructuredRequirement[];
  raw: string[];
}

export interface StructuredRequirement {
  text: string;
  type: 'years' | 'degree' | 'cert' | 'clearance' | 'citizenship' | 'other';
  yearsMin?: number;
  yearsMax?: number | null;
  degreeType?: string;
}

export interface KeywordExtractionOptions {
  removeDigits?: boolean;
  lowercase?: boolean;
  extractPhrases?: boolean;
  minLength?: number;
}

type Section = { start: number; end: number; weight: number };

const HIGH =
  /\b(requirements?|qualifications?|required skills?|must have|what you'll need|key requirements|minimum qualifications|basic qualifications)\b/i;
const MED =
  /\b(preferred|nice to have|bonus|desired|optional|ideal|plus|preferred qualifications)\b/i;
const LOW =
  /\b(about (us|the team|the role|the company)|benefits?|perks?|compensation|salary|location|equal opportunity|diversity|inclusion|how to apply|application|company overview|who we are|our mission)\b/i;

function parseSections(text: string): Section[] {
  const secs: Section[] = [];
  let cur: Section | null = null;
  let pos = 0;
  for (const line of text.split('\n')) {
    const start = pos,
      end = pos + line.length,
      t = line.trim().toLowerCase();
    pos = end + 1;
    if (!t || t.length > 80) {
      if (cur) cur.end = end;
      continue;
    }
    const hasSectionKeyword = HIGH.test(t) || MED.test(t) || LOW.test(t);
    const isHdr =
      t.endsWith(':') ||
      t.endsWith('—') ||
      t.endsWith('-') ||
      (t === t.toUpperCase() && t.length > 3 && t.length < 50) ||
      (/^\s*(?:\d+\.|[-*•])\s*/.test(line) && hasSectionKeyword && t.length < 60) ||
      (hasSectionKeyword && t.length < 60 && !/[.!?]\s*$/.test(line));
    if (!isHdr) {
      if (cur) cur.end = end;
      continue;
    }
    if (cur) secs.push(cur);
    let w = 1;
    if (HIGH.test(t)) w = 3;
    else if (MED.test(t)) w = 2;
    else if (LOW.test(t)) w = 0.3;
    cur = { start, end, weight: w };
  }
  if (cur) {
    cur.end = text.length;
    secs.push(cur);
  }
  if (secs.length === 0) secs.push({ start: 0, end: text.length, weight: 1 });
  return secs;
}

const secWeight = (p: number, secs: Section[]): number => {
  for (const s of secs) if (p >= s.start && p <= s.end) return s.weight;
  return 1;
};

const STOP = new Set(
  'experience,work,working,team,ability,skills,skill,strong,excellent,good,great,passion,passionate,opportunity,role,position,job,candidate,applicant,employee,employer,company,organization,looking,seeking,join,us,we,our,able,capable,responsible,responsibilities,detail,oriented,self,motivated,driven,results,fast,paced,environment,dynamic,collaborative,culture,values,mission,vision,growth,career,development,benefits,compensation,salary,remote,hybrid,onsite,office,location,full,time,part,contract,temporary,permanent,flexible,adaptable,proactive,initiative,communication,communicate,interpersonal,leadership,manage,management,manager,supervise,supervision,coordinate,coordination,organize,organization,plan,planning,schedule,scheduling,report,reporting,analyze,analysis,analytical,evaluate,evaluation,review,monitor,monitoring,track,tracking,maintain,maintenance,support,supporting,assist,assistance,help,helping,provide,providing,ensure,ensuring,perform,performing,execute,executing,implement,implementation,develop,development,developing,design,designing,create,creating,build,building,make,making,produce,producing,deliver,delivering,complete,completing,achieve,achieving,meet,meeting,exceed,exceeding,goal,goals,objective,objectives,target,targets,deadline,deadlines,project,projects,program,programs,process,processes,procedure,procedures,policy,policies,standard,standards,best,practice,practices,compliance,regulatory,regulation,guideline,guidelines,protocol,protocols,framework,methodology,approach,strategy,strategic,tactical,operational,functional,technical,business,commercial,financial,fiscal,budget,budgeting,forecast,forecasting,revenue,profit,cost,expense,expenditure,investment,roi,kpi,metric,metrics,performance,quality,efficiency,effectiveness,productivity,output,outcome,result,impact,value,benefit,success,successful,risk,risks,issue,issues,problem,problems,challenge,challenges,solution,solutions,improve,improvement,improving,enhance,enhancement,enhancing,optimize,optimization,optimizing,organize,organized,outstanding,partnership,prioritize,resource,resources,service,services,task,tasks,technology,technologies,training,understand,understanding,utilize,utilizing,willing,workplace,year,years'.split(
    ','
  )
);

const FUNCTION_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'to',
  'of',
  'in',
  'on',
  'at',
  'by',
  'for',
  'with',
  'as',
  'from',
  'into',
  'through',
  'during',
  'before',
  'after',
  'above',
  'below',
  'between',
  'under',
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
  'could',
  'should',
  'may',
  'might',
  'must',
  'shall',
  'can',
  'it',
  'this',
  'that',
  'these',
  'those',
  'there',
  'here',
  'where',
  'when',
  'why',
  'how',
  'what',
  'who',
  'whom',
  'whose',
  'which',
  'while',
  'if',
  'because',
  'although',
  'though',
  'since',
  'until',
  'unless',
  'than',
  'too',
  'very',
  'so',
  'just',
  'only',
  'also',
  'even',
  'both',
  'all',
  'any',
  'each',
  'every',
  'everyone',
  'everything',
  'everybody',
  'few',
  'more',
  'most',
  'much',
  'many',
  'other',
  'some',
  'such',
  'no',
  'nor',
  'not',
  'own',
  'same',
  'including',
  'included',
  'within',
  'without',
  'against',
  'among',
  'across',
  'around',
  'toward',
  'towards',
  's',
  't',
]);

export function isNoise(t: string): boolean {
  const s = t.toLowerCase().trim();
  if (s.length < 4 || /^\d+$/.test(s)) return true;
  if (STOP.has(s)) return true;
  const w = s.split(/\s+/);
  if (w.length === 1) {
    // Single word: reject if in STOP or FUNCTION_WORDS
    return STOP.has(w[0]) || FUNCTION_WORDS.has(w[0]);
  }
  // Multi-word: reject if ALL words are stopwords, or starts/ends with function word
  if (w.every((x) => STOP.has(x))) return true;
  if (FUNCTION_WORDS.has(w[0]) || FUNCTION_WORDS.has(w[w.length - 1])) return true;
  if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$/i.test(s)) return true;
  if (LOCATION_WORDS.has(s)) return true;
  return false;
}

const PUNCT_RE = /[.,;:!?()—–…]/;
const SECTION_HDR_RE =
  /\b(minimum|qualifications?|preferred|requirements?|responsibilities?|about|overview|summary|description|introduction|background|company|culture|perks|benefits?|compensation)\b/i;

function isQualityPhrase(t: string, maxWords: number): boolean {
  if (!t || t.length < 4 || PUNCT_RE.test(t)) return false;
  const words = t.trim().split(/\s+/);
  if (words.length > maxWords || (words.length > 1 && SECTION_HDR_RE.test(t))) return false;
  return true;
}

const REQ_RE = [
  /\b\d+\+?\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:experience|exp))?/i, // "5+ years", "5+ years of experience"
  /\b\d+\s*[-–—]\s*\d+\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:experience|exp))?/i, // "3-5 years"
  /\b\d+\s+to\s+\d+\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:experience|exp))?/i, // "3 to 5 years"
  /\b(?:bachelor'?s?|master'?s?|ph\.?d\.?|mba|md|jd)\b/i,
  /\b(?:certification|certified|license|licensed)\b/i,
  /\b(?:security clearance|ts\/sci|secret clearance|top secret)\b/i,
  /\b(?:us citizen|citizenship required)\b/i,
];

function classifyReqType(text: string): StructuredRequirement['type'] {
  if (/\d+\+?\s*(?:years?|yrs?)/i.test(text)) return 'years';
  if (/\b(?:bachelor'?s?|master'?s?|ph\.?d\.?|mba|md|jd)\b/i.test(text)) return 'degree';
  if (/\b(?:certification|certified|license|licensed)\b/i.test(text)) return 'cert';
  if (/\b(?:security clearance|ts\/sci|secret clearance|top secret)\b/i.test(text))
    return 'clearance';
  if (/\b(?:us citizen|citizenship required)\b/i.test(text)) return 'citizenship';
  return 'other';
}

function parseYears(text: string): { min: number; max: number | null } | null {
  const m =
    text.match(/(\d+)\+\s*(?:years?|yrs?)/i) ||
    text.match(/(\d+)\s*[-–—]\s*(\d+)\s*(?:years?|yrs?)/i) ||
    text.match(/(\d+)\s+to\s+(\d+)\s*(?:years?|yrs?)/i) ||
    text.match(/(\d+)\s*(?:years?|yrs?)/i);
  if (!m) return null;
  if (m[2] && !isNaN(Number(m[2]))) return { min: Number(m[1]), max: Number(m[2]) };
  return { min: Number(m[1]), max: null };
}

function parseDegree(text: string): string | undefined {
  const m = text.match(/\b(bachelor'?s?|master'?s?|ph\.?d\.?|mba|md|jd)\b/i);
  return m ? m[0] : undefined;
}

function extractRequirementsByRegex(
  text: string,
  secs: Section[]
): { mustHaves: StructuredRequirement[]; shouldHaves: StructuredRequirement[] } {
  const mustHaves = new Map<string, StructuredRequirement>();
  const shouldHaves = new Map<string, StructuredRequirement>();

  for (const re of REQ_RE) {
    const gRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    for (const m of text.matchAll(gRe)) {
      if (m.index == null) continue;
      const snippet = m[0].trim().replace(/[,;:!?.…]+$/, '');
      if (snippet.length < 3 || snippet.length > 80) continue;

      const w = secWeight(m.index, secs);
      const type = classifyReqType(snippet);
      const parsed: StructuredRequirement = { text: snippet, type };
      if (type === 'years') {
        const y = parseYears(snippet);
        if (y) {
          parsed.yearsMin = y.min;
          parsed.yearsMax = y.max;
        }
      }
      if (type === 'degree') {
        parsed.degreeType = parseDegree(snippet);
      }

      const key = snippet.toLowerCase();
      if (w >= 2.5) mustHaves.set(key, parsed);
      else if (w >= 1.5) shouldHaves.set(key, parsed);
    }
  }

  return {
    mustHaves: Array.from(mustHaves.values()).slice(0, 8),
    shouldHaves: Array.from(shouldHaves.values()).slice(0, 6),
  };
}

export const isRequirement = (t: string): boolean => REQ_RE.some((re) => re.test(t));

export function isToolKeyword(t: string): boolean {
  const s = t.toLowerCase();
  return (
    KNOWN_TOOLS.has(s) ||
    LANGS.has(s) ||
    s.split(/\s+/).some((w) => KNOWN_TOOLS.has(w) || LANGS.has(w)) ||
    TOOL_PATTERNS.some((re) => re.test(t))
  );
}

type Cand = { text: string; score: number; length: number };

/** Extract adjacent word pairs (bigrams) from high-weight sections.
 *  Tracks ALL word positions so noise-filtered words don't create false adjacencies. */
function extractBigrams(text: string, secs: Section[]): Map<string, number> {
  const bigrams = new Map<string, number>();
  const wordRe = /\b[a-zA-Z]{2,}\b/g;
  let prev: { text: string; pos: number } | null = null;
  let m: RegExpExecArray | null;
  while ((m = wordRe.exec(text)) !== null) {
    const t = m[0].toLowerCase();
    const pos = m.index;
    if (prev) {
      const gapText = text.slice(prev.pos + prev.text.length, pos);
      // Reject if gap contains a newline, clause punctuation, or another word
      if (
        !gapText.includes('\n') &&
        !/[.,;:!?()—–…]/.test(gapText) &&
        !/[a-z]{3,}/i.test(gapText) &&
        gapText.length <= 25
      ) {
        const w1 = secWeight(prev.pos, secs);
        const w2 = secWeight(pos, secs);
        const w = Math.max(w1, w2);
        if (w >= 1.5 && !isNoise(prev.text) && !isNoise(t)) {
          const bg = `${prev.text} ${t}`;
          if (isQualityPhrase(bg, 6) && !isNoise(bg)) {
            bigrams.set(bg, (bigrams.get(bg) || 0) + w * 2);
          }
        }
      }
    }
    prev = isNoise(t) || !isQualityPhrase(t, 6) ? null : { text: t, pos };
  }
  return bigrams;
}

async function extractWithWASM(text: string): Promise<ExtractedKeywords> {
  const secs = parseSections(text);
  const { mustHaves, shouldHaves } = extractRequirementsByRegex(text, secs);
  const requirements = [...mustHaves.map((r) => r.text), ...shouldHaves.map((r) => r.text)];
  const [skillPhrases, phrases, tfidf] = await Promise.all([
    extractSkillPhrases(text),
    extractPhrases(text),
    wasmKeywords(text, 50),
  ]);
  const cands = new Map<string, Cand>();
  const add = (t: string, score: number, len: number) => {
    if (!isQualityPhrase(t, 6) || isNoise(t)) return;
    const k = t.toLowerCase();
    if (cands.has(k)) return;
    cands.set(k, { text: t, score, length: len });
  };
  for (const p of skillPhrases) {
    const w = secWeight(p.startPosition, secs);
    if (w < 1.5) continue;
    add(p.text, (p.score || 0.5) * w * (p.words.length > 1 ? 1.5 : 1), p.words.length);
  }
  for (const p of phrases) {
    if (p.pattern !== 'NounPhrase' && p.pattern !== 'ProperNounSequence') continue;
    const w = secWeight(p.startPosition, secs);
    if (w < 1.5) continue;
    add(p.text, (p.score || 0.5) * w * (p.words.length > 1 ? 1.5 : 1), p.words.length);
  }
  const maxScore = Math.max(...tfidf.map((kw) => kw.score), 0.001);
  for (const kw of tfidf) {
    const t = kw.term.trim();
    if (!isQualityPhrase(t, 6) || isNoise(t)) continue;
    if (t.includes(' ')) {
      add(t, kw.score, t.split(/\s+/).length);
      continue;
    }
    if (kw.score < maxScore * 0.15) continue;
    add(t, kw.score, 1);
  }
  // Supplement with bigrams from high-weight sections (always, not just backup)
  for (const [bg, score] of extractBigrams(text, secs)) {
    const k = bg.toLowerCase();
    if (!cands.has(k)) {
      cands.set(k, { text: bg, score: score * 0.8, length: 2 });
    }
  }

  const sorted = Array.from(cands.values()).sort((a, b) => b.score - a.score);
  const skills: string[] = [];
  const tools: string[] = [];
  for (const c of sorted) (isToolKeyword(c.text) ? tools : skills).push(c.text);
  return {
    skills: skills.slice(0, 12),
    knowledge: [],
    tools: tools.slice(0, 8),
    requirements,
    mustHaves,
    shouldHaves,
    raw: sorted.slice(0, 20).map((c) => c.text),
  };
}

function extractFallback(text: string): ExtractedKeywords {
  const secs = parseSections(text);
  const { mustHaves, shouldHaves } = extractRequirementsByRegex(text, secs);
  const requirements = [...mustHaves.map((r) => r.text), ...shouldHaves.map((r) => r.text)];

  const re = /\b[a-zA-Z]{2,}\b/g;
  const freq = new Map<string, number>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const t = m[0].trim().toLowerCase();
    if (!isQualityPhrase(t, 6) || isNoise(t)) continue;
    const w = secWeight(m.index, secs);
    if (w < 1.5) continue;
    freq.set(t, (freq.get(t) || 0) + w);
  }

  const sorted = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t);
  const skills: string[] = [];
  const tools: string[] = [];
  for (const t of sorted) (isToolKeyword(t) ? tools : skills).push(t);
  return {
    skills: skills.slice(0, 12),
    knowledge: [],
    tools: tools.slice(0, 8),
    requirements,
    mustHaves,
    shouldHaves,
    raw: sorted.slice(0, 20),
  };
}

export async function extractKeywords(
  text: string,
  _options: KeywordExtractionOptions = {}
): Promise<ExtractedKeywords> {
  try {
    const r = await extractWithWASM(text);
    if (r.skills.length === 0 && r.tools.length === 0 && r.raw.length === 0) {
      throw new Error('empty');
    }
    log.debug(`WASM:${r.skills.length}S ${r.tools.length}T ${r.requirements.length}R`);
    return r;
  } catch (err) {
    log.warn('WASM failed, fallback', err);
    return extractFallback(text);
  }
}

export function extractYearsOfExperience(text: string): { min: number; max: number | null } | null {
  const m = text.match(/(\d+)(?:\+|(?:\s*(?:to|[-–—])\s*)(\d+))?\s*(?:years?|yrs?)/i);
  if (!m) return null;
  return { min: Number(m[1]), max: m[2] && !isNaN(Number(m[2])) ? Number(m[2]) : null };
}

export function normalizeSkill(s: string): string {
  const r = s.toLowerCase().replace(/[^\w\s]/g, '');
  return r.trim();
}

export function areSimilarSkills(a: string, b: string): boolean {
  const n1 = normalizeSkill(a),
    n2 = normalizeSkill(b);
  if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;
  return 1 - levenshtein(n1, n2) / Math.max(n1.length, n2.length) >= 0.8;
}

function levenshtein(a: string, b: string): number {
  const m: number[][] = [];
  for (let i = 0; i <= b.length; i++) m[i] = [i];
  for (let j = 0; j <= a.length; j++) m[0][j] = j;
  for (let i = 1; i <= b.length; i++)
    for (let j = 1; j <= a.length; j++)
      m[i][j] =
        b[i - 1] === a[j - 1]
          ? m[i - 1][j - 1]
          : Math.min(m[i - 1][j - 1], m[i][j - 1], m[i - 1][j]) + 1;
  return m[b.length][a.length];
}
