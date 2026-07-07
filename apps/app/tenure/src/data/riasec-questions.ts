/**
 * O*NET Interest Profiler Short Form (60 questions)
 *
 * Licensed under Creative Commons Attribution 4.0 International License
 * Source: U.S. Department of Labor, Employment and Training Administration
 * https://www.onetcenter.org/IP.html
 *
 * Questions cycle through RIASEC areas:
 * 1=R, 2=I, 3=A, 4=S, 5=E, 6=C, 7=R, 8=I, ... (repeating pattern)
 */

export type RiasecArea =
  | 'realistic'
  | 'investigative'
  | 'artistic'
  | 'social'
  | 'enterprising'
  | 'conventional';

export interface RiasecQuestion {
  index: number;
  area: RiasecArea;
  text: string;
}

// Area mapping: index % 6 determines the area
const AREA_ORDER: RiasecArea[] = [
  'realistic',
  'investigative',
  'artistic',
  'social',
  'enterprising',
  'conventional',
];

export function getAreaForQuestion(index: number): RiasecArea {
  // Questions are 1-indexed, areas cycle every 6 questions
  return AREA_ORDER[(index - 1) % 6];
}

// The 60 Interest Profiler questions
// Format: "Like" activities that represent each RIASEC type
export const RIASEC_QUESTIONS: RiasecQuestion[] = [
  // Round 1 (Q1-6)
  { index: 1, area: 'realistic', text: 'Build kitchen cabinets' },
  { index: 2, area: 'investigative', text: 'Lay brick or tile' },
  { index: 3, area: 'artistic', text: 'Develop a new medicine' },
  { index: 4, area: 'social', text: 'Study ways to reduce water pollution' },
  { index: 5, area: 'enterprising', text: 'Write books or plays' },
  { index: 6, area: 'conventional', text: 'Study a musical instrument' },

  // Round 2 (Q7-12)
  { index: 7, area: 'realistic', text: 'Teach an individual an exercise routine' },
  { index: 8, area: 'investigative', text: 'Help people with personal or emotional problems' },
  { index: 9, area: 'artistic', text: 'Buy and sell stocks and bonds' },
  { index: 10, area: 'social', text: 'Manage a retail store' },
  { index: 11, area: 'enterprising', text: 'Develop a spreadsheet using computer software' },
  { index: 12, area: 'conventional', text: 'Proofread records or forms' },

  // Round 3 (Q13-18)
  { index: 13, area: 'realistic', text: 'Repair household appliances' },
  { index: 14, area: 'investigative', text: 'Raise fish in a fish hatchery' },
  { index: 15, area: 'artistic', text: 'Conduct chemical experiments' },
  { index: 16, area: 'social', text: 'Study the movement of planets' },
  { index: 17, area: 'enterprising', text: 'Compose or arrange music' },
  { index: 18, area: 'conventional', text: 'Draw pictures' },

  // Round 4 (Q19-24)
  { index: 19, area: 'realistic', text: 'Give career guidance to people' },
  { index: 20, area: 'investigative', text: 'Perform rehabilitation therapy' },
  { index: 21, area: 'artistic', text: 'Operate a beauty salon or barber shop' },
  { index: 22, area: 'social', text: 'Manage a department within a large company' },
  { index: 23, area: 'enterprising', text: 'Install software across computers on a large network' },
  { index: 24, area: 'conventional', text: 'Operate a calculator' },

  // Round 5 (Q25-30)
  { index: 25, area: 'realistic', text: 'Assemble electronic parts' },
  {
    index: 26,
    area: 'investigative',
    text: 'Drive a truck to deliver packages to offices and homes',
  },
  { index: 27, area: 'artistic', text: 'Examine blood samples using a microscope' },
  { index: 28, area: 'social', text: 'Investigate the cause of a fire' },
  { index: 29, area: 'enterprising', text: 'Create special effects for movies' },
  { index: 30, area: 'conventional', text: 'Paint sets for plays' },

  // Round 6 (Q31-36)
  { index: 31, area: 'realistic', text: 'Do volunteer work at a non-profit organization' },
  { index: 32, area: 'investigative', text: 'Teach children how to play sports' },
  { index: 33, area: 'artistic', text: 'Start your own business' },
  { index: 34, area: 'social', text: 'Negotiate business contracts' },
  { index: 35, area: 'enterprising', text: 'Keep shipping and receiving records' },
  { index: 36, area: 'conventional', text: 'Calculate the wages of employees' },

  // Round 7 (Q37-42)
  { index: 37, area: 'realistic', text: 'Test the quality of parts before shipment' },
  { index: 38, area: 'investigative', text: 'Repair and install locks' },
  { index: 39, area: 'artistic', text: 'Develop a way to better predict the weather' },
  { index: 40, area: 'social', text: 'Work in a biology lab' },
  { index: 41, area: 'enterprising', text: 'Write scripts for movies or television shows' },
  { index: 42, area: 'conventional', text: 'Perform jazz or tap dance' },

  // Round 8 (Q43-48)
  { index: 43, area: 'realistic', text: 'Teach sign language to people with hearing disabilities' },
  { index: 44, area: 'investigative', text: 'Help conduct a group therapy session' },
  { index: 45, area: 'artistic', text: 'Represent a client in a lawsuit' },
  { index: 46, area: 'social', text: 'Market a new line of clothing' },
  { index: 47, area: 'enterprising', text: 'Inventory supplies using a hand-held computer' },
  { index: 48, area: 'conventional', text: 'Record rent payments' },

  // Round 9 (Q49-54)
  { index: 49, area: 'realistic', text: 'Set up and operate machines to make products' },
  { index: 50, area: 'investigative', text: 'Put out forest fires' },
  { index: 51, area: 'artistic', text: 'Invent a replacement for sugar' },
  { index: 52, area: 'social', text: 'Do laboratory tests to identify diseases' },
  { index: 53, area: 'enterprising', text: 'Design artwork for magazines' },
  { index: 54, area: 'conventional', text: 'Edit movies' },

  // Round 10 (Q55-60)
  { index: 55, area: 'realistic', text: 'Take care of children at a day-care center' },
  { index: 56, area: 'investigative', text: 'Teach a high-school class' },
  { index: 57, area: 'artistic', text: 'Sell merchandise at a department store' },
  { index: 58, area: 'social', text: 'Manage a clothing store' },
  { index: 59, area: 'enterprising', text: 'Keep inventory records' },
  { index: 60, area: 'conventional', text: 'Stamp, sort, and distribute mail for an organization' },
];

// RIASEC area descriptions (for results display)
export const RIASEC_DESCRIPTIONS: Record<RiasecArea, { title: string; description: string }> = {
  realistic: {
    title: 'Realistic',
    description:
      'Realistic occupations frequently involve work activities that include practical, hands-on problems and solutions. They often deal with plants, animals, and real-world materials like wood, tools, and machinery. Many of the occupations require working outside, and do not involve a lot of paperwork or working closely with others.',
  },
  investigative: {
    title: 'Investigative',
    description:
      'Investigative occupations frequently involve working with ideas, and require an extensive amount of thinking. These occupations can involve searching for facts and figuring out problems mentally.',
  },
  artistic: {
    title: 'Artistic',
    description:
      'Artistic occupations frequently involve working with forms, designs and patterns. They often require self-expression and the work can be done without following a clear set of rules.',
  },
  social: {
    title: 'Social',
    description:
      'Social occupations frequently involve working with, communicating with, and teaching people. These occupations often involve helping or providing service to others.',
  },
  enterprising: {
    title: 'Enterprising',
    description:
      'Enterprising occupations frequently involve starting up and carrying out projects. These occupations can involve leading people and making many decisions. Sometimes they require risk taking and often deal with business.',
  },
  conventional: {
    title: 'Conventional',
    description:
      'Conventional occupations frequently involve following set procedures and routines. These occupations can include working with data and details more than with ideas. Usually there is a clear line of authority to follow.',
  },
};

/**
 * Calculate RIASEC scores from answers locally (no API needed)
 *
 * @param answers - Array of 60 answers as strings ('1'-'5' or '?' for unanswered)
 * @returns RIASEC scores object or null if answers are incomplete
 */
export function calculateRiasecScores(
  answers: string[]
): Record<RiasecArea, { score: number; title: string; description: string }> | null {
  if (answers.length !== 60) return null;

  // Check all questions are answered
  const unanswered = answers.filter((a) => a === '?').length;
  if (unanswered > 0) return null;

  // Initialize scores
  const scores: Record<RiasecArea, number> = {
    realistic: 0,
    investigative: 0,
    artistic: 0,
    social: 0,
    enterprising: 0,
    conventional: 0,
  };

  // Sum scores for each area
  answers.forEach((answer, index) => {
    const area = getAreaForQuestion(index + 1); // Questions are 1-indexed
    const value = parseInt(answer, 10);
    if (!isNaN(value) && value >= 1 && value <= 5) {
      scores[area] += value;
    }
  });

  // Build result with descriptions
  const result: Record<RiasecArea, { score: number; title: string; description: string }> =
    {} as Record<RiasecArea, { score: number; title: string; description: string }>;

  for (const area of AREA_ORDER) {
    result[area] = {
      score: scores[area],
      title: RIASEC_DESCRIPTIONS[area].title,
      description: RIASEC_DESCRIPTIONS[area].description,
    };
  }

  return result;
}

/**
 * Convert local questions to the format expected by the UI
 */
export function getLocalQuestions(): { index: number; area: string; text: string }[] {
  return RIASEC_QUESTIONS.map((q) => ({
    index: q.index,
    area: q.area,
    text: q.text,
  }));
}
