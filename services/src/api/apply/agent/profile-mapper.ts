/**
 * Profile Mapper
 *
 * Maps a user's TACo profile (resume + pipeline profile) into a flat
 * ApplicationProfile that the form-filler and Claude can use to answer
 * any question an application form might ask.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// ============================================================================
// INPUT TYPES (mirrors what we pull from D1 sync)
// ============================================================================

export interface RawProfile {
  // From pipeline profile
  fullName: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  country?: string;
  linkedIn?: string;
  portfolio?: string;
  githubUrl?: string;

  // From master resume
  summary?: string;
  experiences: {
    title: string;
    company: string;
    startDate: string; // YYYY-MM
    endDate?: string; // YYYY-MM or null = current
    location?: string;
    bullets: string[];
    skills: string[];
  }[];
  education: {
    institution: string;
    degree: string;
    field?: string;
    graduationYear?: string;
    gpa?: number;
  }[];
  skills: string[];
  certifications?: string[];

  // Job context
  targetJobTitle: string;
  targetCompany: string;
  jobDescriptionText: string;
  coverLetter?: string;
}

// ============================================================================
// OUTPUT TYPE — flat dict that covers every common ATS field
// ============================================================================

export interface ApplicationProfile {
  // Identity
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  phoneFormatted: string; // (555) 123-4567

  // Location
  city: string;
  state: string;
  country: string;
  zipCode: string; // often unknown — empty string
  address: string; // "City, State" if no street

  // Online presence
  linkedIn: string;
  portfolio: string;
  github: string;
  website: string;

  // Work authorization (US defaults — agent will adapt per country)
  authorizedToWork: boolean;
  requiresSponsorship: boolean;
  citizenshipStatus: string; // "US Citizen / Permanent Resident"

  // Job preferences
  targetJobTitle: string;
  yearsOfExperience: number;
  desiredSalary: string; // "Open to discussion"
  availableStartDate: string; // "2 weeks notice" or "Immediately"
  workType: string; // "Full-time"
  remotePreference: string; // "Open to remote or hybrid"
  willingToRelocate: boolean;

  // Summary / cover letter
  professionalSummary: string;
  coverLetter: string;

  // Current employment
  currentEmployer: string;
  currentTitle: string;
  currentlyEmployed: boolean;

  // Most recent experience (for "last job" fields)
  lastJobTitle: string;
  lastCompany: string;
  lastStartDate: string;
  lastEndDate: string;
  lastResponsibilities: string;

  // Education
  highestDegree: string; // "Bachelor of Science"
  degreeField: string; // "Computer Science"
  university: string;
  graduationYear: string;
  gpa: string; // "3.8" or "" if unknown

  // Skills (comma-separated for text fields, array for multi-select)
  skillsList: string;
  skillsArray: string[];
  topSkills: string; // Top 5 comma-separated

  // References
  referencesAvailable: string; // "Available upon request"

  // Disability / veteran (EEO fields — default to decline to answer)
  veteranStatus: string; // "I prefer not to answer"
  disabilityStatus: string; // "I prefer not to answer"
  gender: string; // "I prefer not to answer"
  ethnicity: string; // "I prefer not to answer"
  race: string; // "I prefer not to answer"

  // Raw data for Claude to use for custom questions
  _rawExperiences: RawProfile['experiences'];
  _rawEducation: RawProfile['education'];
  _jobDescription: string;
}

// ============================================================================
// MAPPER
// ============================================================================

export function buildApplicationProfile(raw: RawProfile): ApplicationProfile {
  const nameParts = raw.fullName.trim().split(/\s+/);
  const firstName = nameParts[0] ?? '';
  const lastName = (nameParts.slice(1).join(' ') || nameParts[0]) ?? '';

  const phone = raw.phone ?? '';
  const phoneFormatted = formatPhone(phone);

  const mostRecentExp = raw.experiences[0];
  const isCurrentlyEmployed = mostRecentExp ? !mostRecentExp.endDate : false;

  const highestEdu = raw.education[0];
  const yearsExp = calculateYearsOfExperience(raw.experiences);

  return {
    // Identity
    firstName,
    lastName,
    fullName: raw.fullName,
    email: raw.email,
    phone,
    phoneFormatted,

    // Location
    city: raw.city ?? '',
    state: raw.state ?? '',
    country: raw.country ?? 'United States',
    zipCode: '',
    address: [raw.city, raw.state].filter(Boolean).join(', '),

    // Online presence
    linkedIn: raw.linkedIn ?? '',
    portfolio: raw.portfolio ?? '',
    github: raw.githubUrl ?? '',
    website: raw.portfolio ?? raw.linkedIn ?? '',

    // Work auth
    authorizedToWork: true,
    requiresSponsorship: false,
    citizenshipStatus: 'US Citizen / Permanent Resident',

    // Job preferences
    targetJobTitle: raw.targetJobTitle,
    yearsOfExperience: yearsExp,
    desiredSalary: 'Open to discussion',
    availableStartDate: '2 weeks',
    workType: 'Full-time',
    remotePreference: 'Open to remote or hybrid',
    willingToRelocate: false,

    // Summary
    professionalSummary: raw.summary ?? buildSummaryFromExp(raw.experiences, raw.targetJobTitle),
    coverLetter: raw.coverLetter ?? '',

    // Current employment
    currentEmployer: isCurrentlyEmployed ? (mostRecentExp?.company ?? '') : '',
    currentTitle: isCurrentlyEmployed ? (mostRecentExp?.title ?? '') : '',
    currentlyEmployed: isCurrentlyEmployed,

    // Last job
    lastJobTitle: mostRecentExp?.title ?? '',
    lastCompany: mostRecentExp?.company ?? '',
    lastStartDate: mostRecentExp?.startDate ?? '',
    lastEndDate: mostRecentExp?.endDate ?? 'Present',
    lastResponsibilities: mostRecentExp?.bullets.slice(0, 3).join(' ') ?? '',

    // Education
    highestDegree: highestEdu
      ? `${highestEdu.degree}${highestEdu.field ? ' of ' + highestEdu.field : ''}`
      : '',
    degreeField: highestEdu?.field ?? '',
    university: highestEdu?.institution ?? '',
    graduationYear: highestEdu?.graduationYear ?? '',
    gpa: highestEdu?.gpa ? String(highestEdu.gpa) : '',

    // Skills
    skillsList: raw.skills.join(', '),
    skillsArray: raw.skills,
    topSkills: raw.skills.slice(0, 5).join(', '),

    // References
    referencesAvailable: 'Available upon request',

    // EEO (always decline to disclose by default)
    veteranStatus: 'I prefer not to answer',
    disabilityStatus: 'I prefer not to answer',
    gender: 'I prefer not to answer',
    ethnicity: 'I prefer not to answer',
    race: 'I prefer not to answer',

    // Raw for Claude
    _rawExperiences: raw.experiences,
    _rawEducation: raw.education,
    _jobDescription: raw.jobDescriptionText,
  };
}

// ============================================================================
// HELPERS
// ============================================================================

function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits[0] === '1') {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return phone;
}

function calculateYearsOfExperience(experiences: RawProfile['experiences']): number {
  if (experiences.length === 0) return 0;

  let totalMonths = 0;
  const now = new Date();

  for (const exp of experiences) {
    try {
      const start = parseYYYYMM(exp.startDate);
      const end = exp.endDate ? parseYYYYMM(exp.endDate) : now;
      const months =
        (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
      totalMonths += Math.max(0, months);
    } catch {
      // Skip malformed dates
    }
  }

  return Math.round(totalMonths / 12);
}

function parseYYYYMM(str: string): Date {
  const [year, month] = str.split('-').map(Number);
  return new Date(year, (month || 1) - 1, 1);
}

function buildSummaryFromExp(experiences: RawProfile['experiences'], targetTitle: string): string {
  const years = calculateYearsOfExperience(experiences);
  const recentTitle = experiences[0]?.title ?? targetTitle;
  const recentCompany = experiences[0]?.company ?? '';
  return `${years}+ years of experience as ${recentTitle}${recentCompany ? ` at ${recentCompany}` : ''}. Seeking ${targetTitle} role.`;
}
