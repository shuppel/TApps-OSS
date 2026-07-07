import { logger } from '@shared/auth'
import { searchJobTitleMappings } from '../data/job-title-mappings';

// O*NET API response types
type OnetScoreElement = {
  name: string;
  score?: { value?: number; importance?: number };
};

type OnetTechCategory = {
  example?: { name: string }[];
};

type OnetTask = {
  statement?: string;
};

type OnetOccupation = {
  code: string;
  title: string;
};

// Use backend proxy for O*NET API calls
// The proxy handles authentication and rate limiting server-side
const BASE_URL = '/api/onet';

export interface OnetCareer {
  code: string;
  title: string;
  href: string;
  tags: {
    bright_outlook?: boolean;
    green?: boolean;
    apprenticeship?: boolean;
  };
}

export interface OnetSearchResponse {
  start: number;
  end: number;
  total: number;
  career: OnetCareer[];
}

export interface EnhancedOnetCareer extends OnetCareer {
  /** Indicates where the result came from */
  matchSource: 'mapped' | 'onet' | 'both';
  /** For mapped results, the confidence level */
  confidence?: 'high' | 'medium' | 'low';
  /** The job title this was mapped from (if applicable) */
  mappedFrom?: string;
}

export async function searchCareers(keyword: string): Promise<OnetCareer[]> {
  try {
    const response = await globalThis.fetch(
      `${BASE_URL}/search?keyword=${encodeURIComponent(keyword)}`
    );

    if (!response.ok) {
      logger.onet.error('API Error:', response.statusText);
      return [];
    }

    const json = await response.json();
    // Backend proxy wraps response in { success, data, rateLimit }
    if (!json.success) {
      logger.onet.error('API Error:', json.error);
      return [];
    }
    return json.data?.career || [];
  } catch (error) {
    logger.onet.error('Failed to fetch:', error);
    return [];
  }
}

/**
 * Enhanced career search that combines local job title mappings with O*NET API results.
 *
 * This function:
 * 1. First checks local job title mappings for the keyword
 * 2. Also queries the O*NET API with the original keyword
 * 3. Merges results, marking duplicates as 'both'
 * 4. Prioritizes: high-confidence mapped, medium-confidence mapped, then O*NET direct
 * 5. Returns max 15 deduplicated results
 *
 * @param keyword - The search term (job title, occupation, etc.)
 * @returns Array of enhanced career results with match source information
 */
export async function searchCareersEnhanced(keyword: string): Promise<EnhancedOnetCareer[]> {
  // Map to track results by SOC code for deduplication
  const resultsBySoc = new Map<string, EnhancedOnetCareer>();

  // Step 1: Get local job title mappings
  const mappingResults = searchJobTitleMappings(keyword);

  for (const match of mappingResults) {
    for (const mapping of match.entry.mappings) {
      const socCode = mapping.socCode;

      // Only add if not already present (first match wins for mapped results)
      if (!resultsBySoc.has(socCode)) {
        resultsBySoc.set(socCode, {
          code: socCode,
          title: mapping.title,
          href: `${BASE_URL}/mnm/careers/${socCode}`,
          tags: {}, // Mapped results don't have tags; O*NET API will fill these if it returns the same code
          matchSource: 'mapped',
          confidence: mapping.confidence,
          mappedFrom: match.jobTitle,
        });
      }
    }
  }

  // Step 2: Query O*NET API (handle failures gracefully)
  let onetResults: OnetCareer[] = [];
  try {
    onetResults = await searchCareers(keyword);
  } catch (error) {
    logger.onet.warn('API failed, returning mapped results only:', error);
  }

  // Step 3: Merge O*NET results
  for (const onetCareer of onetResults) {
    const existing = resultsBySoc.get(onetCareer.code);

    if (existing) {
      // SOC code exists in mapped results - mark as 'both' and update tags
      existing.matchSource = 'both';
      existing.tags = onetCareer.tags; // Use O*NET's tags as they have real data
    } else {
      // New result from O*NET only
      resultsBySoc.set(onetCareer.code, {
        ...onetCareer,
        matchSource: 'onet',
      });
    }
  }

  // Step 4: Convert to array and sort by priority
  const allResults = Array.from(resultsBySoc.values());

  allResults.sort((a, b) => {
    // Priority order:
    // 1. mapped/both with high confidence
    // 2. mapped/both with medium confidence
    // 3. mapped/both with low confidence
    // 4. onet only

    const getScore = (result: EnhancedOnetCareer): number => {
      if (result.matchSource === 'onet') {
        return 4; // Lowest priority
      }
      // 'mapped' or 'both'
      switch (result.confidence) {
        case 'high':
          return 1;
        case 'medium':
          return 2;
        case 'low':
          return 3;
        default:
          return 4;
      }
    };

    return getScore(a) - getScore(b);
  });

  // Step 5: Return max 15 results
  return allResults.slice(0, 15);
}

export interface OnetQuestion {
  index: number;
  area: string;
  text: string;
}

export interface OnetQuestionsResponse {
  start: number;
  end: number;
  total: number;
  question: OnetQuestion[];
}

export interface RiasecArea {
  score: number;
  description: string;
  title: string;
}

export interface RiasecScoreWithDetails {
  realistic: RiasecArea;
  investigative: RiasecArea;
  artistic: RiasecArea;
  social: RiasecArea;
  enterprising: RiasecArea;
  conventional: RiasecArea;
}

export interface OnetResultResponse {
  result: {
    code: string;
    title: string;
    score: number;
    description: string;
  }[];
}

export async function getInterestProfilerQuestions(
  start: number = 1,
  end: number = 60
): Promise<OnetQuestion[]> {
  try {
    const response = await globalThis.fetch(
      `${BASE_URL}/interestprofiler/questions?start=${start}&end=${end}`
    );

    if (!response.ok) {
      logger.onet.error('API Error:', response.statusText);
      return [];
    }

    const json = await response.json();
    if (!json.success) {
      logger.onet.error('API Error:', json.error);
      return [];
    }
    return json.data?.question || [];
  } catch (error) {
    logger.onet.error('Failed to fetch questions:', error);
    return [];
  }
}

export async function getInterestProfilerResults(
  answers: string
): Promise<RiasecScoreWithDetails | null> {
  try {
    const response = await globalThis.fetch(
      `${BASE_URL}/interestprofiler/results?answers=${answers}`
    );

    if (!response.ok) {
      logger.onet.error('API Error:', response.statusText);
      return null;
    }

    const json = await response.json();
    if (!json.success) {
      logger.onet.error('API Error:', json.error);
      return null;
    }

    const data: OnetResultResponse = json.data;

    // Convert array to object
    const scores: Record<string, unknown> = {};
    data.result.forEach((r) => {
      scores[r.code] = {
        score: r.score,
        description: r.description,
        title: r.title,
      };
    });

    return scores as unknown as RiasecScoreWithDetails;
  } catch (error) {
    logger.onet.error('Failed to fetch results:', error);
    return null;
  }
}

export interface OnetCareerDetails {
  code: string;
  title: string;
  tags: {
    bright_outlook?: boolean;
    green?: boolean;
    apprenticeship?: boolean;
  };
  what_they_do: string;
  on_the_job: string[];
  also_called?: { title: string; summary: boolean }[];
  salary?: {
    annual_median: number;
    hourly_median: number;
  };
  skills?: string[];
}

export async function getCareerDetails(code: string): Promise<OnetCareerDetails | null> {
  try {
    const [careerRes, outlookRes, skillsRes] = await Promise.all([
      globalThis.fetch(`${BASE_URL}/careers/${code}`),
      globalThis.fetch(`${BASE_URL}/careers/${code}/job_outlook`),
      globalThis.fetch(`${BASE_URL}/careers/${code}/skills`),
    ]);

    if (!careerRes.ok) {
      logger.onet.error('API Error (Career):', careerRes.statusText);
      return null;
    }

    const careerJson = await careerRes.json();
    if (!careerJson.success) {
      logger.onet.error('API Error:', careerJson.error);
      return null;
    }
    const careerData = careerJson.data;

    let salaryData = undefined;
    let skillsData = undefined;

    if (outlookRes.ok) {
      const outlookJson = await outlookRes.json();
      if (outlookJson.success && outlookJson.data?.salary) {
        salaryData = {
          annual_median: outlookJson.data.salary.annual_median,
          hourly_median: outlookJson.data.salary.hourly_median,
        };
      }
    }

    if (skillsRes.ok) {
      const skillsJson = await skillsRes.json();
      if (skillsJson.success && skillsJson.data?.element) {
        skillsData = (skillsJson.data.element as OnetScoreElement[]).map((s) => s.name).slice(0, 5);
      }
    }

    return {
      ...careerData,
      salary: salaryData,
      skills: skillsData,
    };
  } catch (error) {
    logger.onet.error('Failed to fetch career details:', error);
    return null;
  }
}

export interface OnetCareerMatch extends OnetCareer {
  fit: number;
}

export interface OnetCareersResponse {
  start: number;
  end: number;
  total: number;
  career: OnetCareerMatch[];
}

export async function getInterestProfilerCareers(
  scores: RiasecScoreWithDetails
): Promise<OnetCareerMatch[]> {
  try {
    const queryParams = new globalThis.URLSearchParams({
      realistic: scores.realistic.score.toString(),
      investigative: scores.investigative.score.toString(),
      artistic: scores.artistic.score.toString(),
      social: scores.social.score.toString(),
      enterprising: scores.enterprising.score.toString(),
      conventional: scores.conventional.score.toString(),
    });

    const response = await globalThis.fetch(
      `${BASE_URL}/interestprofiler/careers?${queryParams.toString()}`
    );

    if (!response.ok) {
      logger.onet.error('API Error:', response.statusText);
      return [];
    }

    const json = await response.json();
    if (!json.success) {
      logger.onet.error('API Error:', json.error);
      return [];
    }
    return json.data?.career || [];
  } catch (error) {
    logger.onet.error('Failed to fetch careers:', error);
    return [];
  }
}

// ============================================================================
// OCCUPATION-SPECIFIC DATA (For Resume Mutation)
// ============================================================================

export interface OnetOccupationSkills {
  skills: { name: string; level: number; importance: number }[];
  knowledge: { name: string; level: number; importance: number }[];
  abilities: { name: string; level: number; importance: number }[];
  technologies: string[];
  tasks: string[];
}

/**
 * Fetch skills, knowledge, abilities, technologies, and tasks for a specific occupation
 *
 * This is used during resume mutation to get industry-specific context
 *
 * @param occupationCode - O*NET-SOC code (e.g., "29-1141.00" for Registered Nurses)
 */
export async function getOccupationDetails(
  occupationCode: string
): Promise<OnetOccupationSkills | null> {
  try {
    const [skillsRes, knowledgeRes, abilitiesRes, techRes, tasksRes] = await Promise.all([
      globalThis.fetch(`${BASE_URL}/occupations/${occupationCode}/summary/skills`),
      globalThis.fetch(`${BASE_URL}/occupations/${occupationCode}/summary/knowledge`),
      globalThis.fetch(`${BASE_URL}/occupations/${occupationCode}/summary/abilities`),
      globalThis.fetch(`${BASE_URL}/occupations/${occupationCode}/summary/technology_skills`),
      globalThis.fetch(`${BASE_URL}/occupations/${occupationCode}/summary/tasks`),
    ]);

    const parseResponse = async (res: globalThis.Response, key: string) => {
      if (!res.ok) return [];
      const json = await res.json();
      if (!json.success) return [];
      return json.data?.[key] || [];
    };

    const skills = await parseResponse(skillsRes, 'element');
    const knowledge = await parseResponse(knowledgeRes, 'element');
    const abilities = await parseResponse(abilitiesRes, 'element');
    const tech = await parseResponse(techRes, 'category');
    const tasks = await parseResponse(tasksRes, 'task');

    return {
      skills: (skills as OnetScoreElement[]).map((s) => ({
        name: s.name,
        level: s.score?.value || 0,
        importance: s.score?.importance || 0,
      })),
      knowledge: (knowledge as OnetScoreElement[]).map((k) => ({
        name: k.name,
        level: k.score?.value || 0,
        importance: k.score?.importance || 0,
      })),
      abilities: (abilities as OnetScoreElement[]).map((a) => ({
        name: a.name,
        level: a.score?.value || 0,
        importance: a.score?.importance || 0,
      })),
      technologies: (tech as OnetTechCategory[]).flatMap(
        (c) => c.example?.map((e) => e.name) || []
      ),
      tasks: (tasks as OnetTask[]).map((t) => t.statement || ''),
    };
  } catch (error) {
    logger.onet.error('Failed to fetch occupation details:', error);
    return null;
  }
}

/**
 * Search for occupation by job title
 *
 * This helps users find the right occupation code when they only have a job title
 *
 * @param title - Job title search term (e.g., "nurse", "software engineer")
 */
export async function searchOccupationByTitle(
  title: string
): Promise<{ code: string; title: string }[]> {
  try {
    const response = await globalThis.fetch(
      `${BASE_URL}/occupation-search?keyword=${encodeURIComponent(title)}`
    );

    if (!response.ok) return [];

    const json = await response.json();
    if (!json.success) return [];

    return (json.data?.occupation || []).map((o: OnetOccupation) => ({
      code: o.code,
      title: o.title,
    }));
  } catch (error) {
    logger.onet.error('Failed to search occupations:', error);
    return [];
  }
}
