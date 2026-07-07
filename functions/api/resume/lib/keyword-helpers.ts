/**
 * Resume Keyword Helpers
 *
 * Shared with /api/resume/mutate.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export interface KeywordSet {
  skills: string[];
  knowledge: string[];
  tools: string[];
  requirements: string[];
}

export function extractKeywordsSimple(text: string): KeywordSet {
  const skills: string[] = [];
  const knowledge: string[] = [];
  const tools: string[] = [];
  const requirements: string[] = [];

  const words = text.match(/\b\w+\b/g) || [];
  const uniqueWords = [...new Set(words.map((w) => w.toLowerCase()))];

  for (const word of uniqueWords) {
    if (word.length < 3) continue;

    if (/years?|degree|bachelor|master|phd|certification/i.test(word)) {
      requirements.push(word);
    } else if (/software|system|platform|tool|crm|erp|ehr|emr/i.test(word)) {
      tools.push(word);
    } else if (word.length > 4) {
      skills.push(word);
    }
  }

  return {
    skills: skills.slice(0, 20),
    knowledge: knowledge.slice(0, 10),
    tools: tools.slice(0, 15),
    requirements: requirements.slice(0, 5),
  };
}

export function findMatches(jdKeywords: KeywordSet, resumeKeywords: KeywordSet): string[] {
  const allJD = [...jdKeywords.skills, ...jdKeywords.knowledge, ...jdKeywords.tools];
  const allResume = [
    ...resumeKeywords.skills,
    ...resumeKeywords.knowledge,
    ...resumeKeywords.tools,
  ];

  const matched: string[] = [];
  for (const jdKw of allJD) {
    for (const resumeKw of allResume) {
      if (
        jdKw.toLowerCase() === resumeKw.toLowerCase() ||
        jdKw.toLowerCase().includes(resumeKw.toLowerCase()) ||
        resumeKw.toLowerCase().includes(jdKw.toLowerCase())
      ) {
        matched.push(jdKw);
        break;
      }
    }
  }

  return [...new Set(matched)];
}

export function findMissing(jdKeywords: KeywordSet, resumeKeywords: KeywordSet): string[] {
  const matched = findMatches(jdKeywords, resumeKeywords);
  const allJD = [...jdKeywords.skills, ...jdKeywords.knowledge, ...jdKeywords.tools];
  return allJD.filter((kw) => !matched.includes(kw)).slice(0, 10);
}

export function reorderSkills(resumeSkills: string[], jdKeywords: string[]): string[] {
  const jdSet = new Set(jdKeywords.map((k) => k.toLowerCase()));
  const matched: string[] = [];
  const unmatched: string[] = [];

  for (const skill of resumeSkills) {
    if (jdSet.has(skill.toLowerCase())) {
      matched.push(skill);
    } else {
      unmatched.push(skill);
    }
  }

  return [...matched, ...unmatched];
}
