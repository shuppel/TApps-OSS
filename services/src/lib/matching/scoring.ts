/**
 * Job-Resume Matching Algorithm
 *
 * Pure algorithmic scoring (TF-IDF + Jaccard) - $0 cost
 * Runs on every job in search results
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// =============================================================================
// TYPES
// =============================================================================

export interface UserResume {
  userId: string;
  skills: string[];
  experience: {
    title: string;
    company: string;
    years: number;
    bullets: string[];
  }[];
  targetSalary?: number;
  preferredLocation?: string;
  remotePreference: 'remote' | 'hybrid' | 'onsite' | 'flexible';
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  description: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  salary?: {
    min?: number;
    max?: number;
  };
}

export interface MatchScore {
  overallScore: number; // 0-100
  skillsScore: number; // 0-100
  levelScore: number; // 0-100
  salaryScore: number; // 0-100
  locationScore: number; // 0-100
  matchedSkills: string[];
  missingSkills: string[];
  reasoning: string[];
}

// =============================================================================
// TF-IDF VECTORIZATION
// =============================================================================

/**
 * Extract keywords using TF-IDF-like scoring
 * Simple implementation: frequency-based with stopword removal
 */
export function extractKeywords(text: string, topN: number = 20): string[] {
  if (!text) return [];

  const stopWords = new Set([
    'a',
    'an',
    'the',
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
    'i',
    'you',
    'he',
    'she',
    'it',
    'we',
    'they',
    'them',
    'their',
    'this',
    'that',
    'these',
    'those',
    'job',
    'position',
    'role',
    'candidate',
    'applicant',
    'employee',
    'employer',
    'work',
    'working',
    'worked',
    'experience',
    'experienced',
    'looking',
    'seeking',
  ]);

  // Normalize and split
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s+#]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w) && !/^\d+$/.test(w));

  // Count frequency
  const freq = new Map<string, number>();
  for (const word of words) {
    freq.set(word, (freq.get(word) || 0) + 1);
  }

  // Return top N by frequency
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([word]) => word);
}

// =============================================================================
// SIMILARITY CALCULATIONS
// =============================================================================

/**
 * Calculate Jaccard similarity between two sets
 * J(A,B) = |A ∩ B| / |A ∪ B|
 */
export function calculateJaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);

  return intersection.size / union.size;
}

/**
 * Calculate cosine similarity between two frequency maps
 */
export function calculateCosineSimilarity(
  vecA: Map<string, number>,
  vecB: Map<string, number>
): number {
  const allKeys = new Set([...vecA.keys(), ...vecB.keys()]);

  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  for (const key of allKeys) {
    const a = vecA.get(key) || 0;
    const b = vecB.get(key) || 0;
    dotProduct += a * b;
    magA += a * a;
    magB += b * b;
  }

  if (magA === 0 || magB === 0) return 0;

  return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
}

// =============================================================================
// LEVEL DETECTION
// =============================================================================

const LEVEL_KEYWORDS: Record<string, number> = {
  junior: 1,
  associate: 1,
  entry: 1,
  mid: 2,
  intermediate: 2,
  senior: 3,
  sr: 3,
  staff: 4,
  principal: 5,
  lead: 5,
  architect: 5,
  manager: 4,
  director: 6,
  vp: 7,
  head: 7,
  cto: 8,
  ceo: 8,
};

export function detectLevel(title: string): number {
  const lower = title.toLowerCase();

  for (const [keyword, level] of Object.entries(LEVEL_KEYWORDS)) {
    if (lower.includes(keyword)) {
      return level;
    }
  }

  return 2; // Default to mid-level
}

export function calculateLevelMatch(userLevel: number, jobLevel: number): number {
  const diff = Math.abs(userLevel - jobLevel);

  if (diff === 0) return 100;
  if (diff === 1) return 80;
  if (diff === 2) return 60;
  if (diff === 3) return 40;
  return 20;
}

// =============================================================================
// SALARY MATCHING
// =============================================================================

export function calculateSalaryMatch(
  userTarget: number | undefined,
  jobSalary: { min?: number; max?: number } | undefined
): number {
  if (!userTarget || !jobSalary) return 50; // Neutral if unknown

  const jobMid = ((jobSalary.min || 0) + (jobSalary.max || jobSalary.min || 0)) / 2;
  if (jobMid === 0) return 50;

  const ratio = userTarget / jobMid;

  if (ratio >= 0.9 && ratio <= 1.1) return 100; // Within 10%
  if (ratio >= 0.8 && ratio <= 1.2) return 80; // Within 20%
  if (ratio >= 0.7 && ratio <= 1.3) return 60; // Within 30%
  if (ratio >= 0.6 && ratio <= 1.4) return 40;
  return 20;
}

// =============================================================================
// LOCATION MATCHING
// =============================================================================

export function calculateLocationMatch(
  userPref: string | undefined,
  jobLocation: string | undefined,
  jobLocationType: string | undefined,
  userRemotePref: string
): number {
  // Remote jobs match well if user wants remote
  if (jobLocationType === 'remote' && userRemotePref === 'remote') return 100;
  if (jobLocationType === 'remote' && userRemotePref === 'flexible') return 90;

  // Onsite/hybrid requires location match
  if (!userPref || !jobLocation) return 50;

  const userLower = userPref.toLowerCase();
  const jobLower = jobLocation.toLowerCase();

  // Exact match
  if (userLower === jobLower) return 100;

  // Partial match (city, state, country)
  if (jobLower.includes(userLower) || userLower.includes(jobLower)) return 80;

  // Same country (rough check)
  const usLocations = ['usa', 'united states', 'us', 'america'];
  const userInUS = usLocations.some((l) => userLower.includes(l));
  const jobInUS = usLocations.some((l) => jobLower.includes(l));
  if (userInUS && jobInUS) return 60;

  return 30;
}

// =============================================================================
// MAIN MATCHING FUNCTION
// =============================================================================

export function calculateMatchScore(resume: UserResume, job: JobListing): MatchScore {
  // 1. Skills matching (50% weight)
  const resumeText = [
    ...resume.skills,
    ...resume.experience.flatMap((e) => [e.title, ...e.bullets]),
  ].join(' ');

  const resumeKeywords = extractKeywords(resumeText, 30);
  const jobKeywords = extractKeywords(job.description, 30);

  const resumeSkillsSet = new Set(resumeKeywords.map((k) => k.toLowerCase()));
  const jobSkillsSet = new Set(jobKeywords.map((k) => k.toLowerCase()));

  const skillsScore = calculateJaccardSimilarity(resumeSkillsSet, jobSkillsSet) * 100;

  // Find matched and missing skills
  const matchedSkills = [...jobSkillsSet].filter((s) => resumeSkillsSet.has(s)).slice(0, 5);
  const missingSkills = [...jobSkillsSet].filter((s) => !resumeSkillsSet.has(s)).slice(0, 5);

  // 2. Level matching (20% weight)
  const userLevel = Math.max(...resume.experience.map((e) => detectLevel(e.title)), 2);
  const jobLevel = detectLevel(job.title);
  const levelScore = calculateLevelMatch(userLevel, jobLevel);

  // 3. Salary matching (15% weight)
  const salaryScore = calculateSalaryMatch(resume.targetSalary, job.salary);

  // 4. Location matching (15% weight)
  const locationScore = calculateLocationMatch(
    resume.preferredLocation,
    job.location,
    job.locationType,
    resume.remotePreference
  );

  // Weighted overall score
  const overallScore = Math.round(
    skillsScore * 0.5 + levelScore * 0.2 + salaryScore * 0.15 + locationScore * 0.15
  );

  // Generate reasoning
  const reasoning: string[] = [];
  if (skillsScore > 70) reasoning.push('Strong skills match');
  if (skillsScore < 40) reasoning.push('Skills gap identified');
  if (levelScore > 80) reasoning.push('Good level fit');
  if (salaryScore > 80) reasoning.push('Salary alignment');
  if (locationScore > 80) reasoning.push('Location match');

  return {
    overallScore,
    skillsScore: Math.round(skillsScore),
    levelScore: Math.round(levelScore),
    salaryScore: Math.round(salaryScore),
    locationScore: Math.round(locationScore),
    matchedSkills,
    missingSkills,
    reasoning,
  };
}

// =============================================================================
// BATCH PROCESSING
// =============================================================================

export function calculateBatchMatchScores(
  resume: UserResume,
  jobs: JobListing[]
): Map<string, MatchScore> {
  const results = new Map<string, MatchScore>();

  for (const job of jobs) {
    const score = calculateMatchScore(resume, job);
    results.set(job.id, score);
  }

  return results;
}

// =============================================================================
// SKILL DATABASE
// =============================================================================

export const COMMON_TECH_SKILLS = new Set([
  'javascript',
  'typescript',
  'python',
  'java',
  'go',
  'rust',
  'c++',
  'c#',
  'ruby',
  'php',
  'react',
  'vue',
  'angular',
  'svelte',
  'solidjs',
  'next.js',
  'nuxt',
  'node.js',
  'express',
  'fastify',
  'nestjs',
  'django',
  'flask',
  'rails',
  'aws',
  'gcp',
  'azure',
  'docker',
  'kubernetes',
  'terraform',
  'cdk',
  'postgresql',
  'mysql',
  'mongodb',
  'redis',
  'elasticsearch',
  'dynamodb',
  'graphql',
  'rest',
  'api',
  'grpc',
  'websockets',
  'git',
  'github',
  'gitlab',
  'ci/cd',
  'jenkins',
  'github actions',
  'machine learning',
  'ai',
  'data science',
  'tensorflow',
  'pytorch',
  'pandas',
  'figma',
  'sketch',
  'adobe xd',
  'design systems',
  'ui/ux',
]);

export function normalizeSkill(skill: string): string {
  const normalized = skill.toLowerCase().trim();

  // Check if it's a known skill
  if (COMMON_TECH_SKILLS.has(normalized)) {
    return normalized;
  }

  // Handle common variations
  const variations: Record<string, string> = {
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    reactjs: 'react',
    vuejs: 'vue',
    node: 'node.js',
    postgres: 'postgresql',
    mongo: 'mongodb',
    k8s: 'kubernetes',
  };

  return variations[normalized] || normalized;
}
