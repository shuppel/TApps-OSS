/**
 * Form Analyzer
 *
 * Uses AI to identify form fields on a job application page and generate
 * values for each field from the applicant's ApplicationProfile.
 *
 * Two-pass approach:
 *   Pass 1: DOM extraction — fast, structured, works on standard ATS forms
 *   Pass 2: AI fallback — AI analyzes a screenshot for complex/JS forms (text-only)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { ApplicationProfile } from './profile-mapper';
import { generateCompletion } from '../../../lib/ai/provider';
import { resolveModelForFeature } from '../../../lib/ai/model-registry';

interface AnalyzerEnv {
  FIREWORKS_API_KEY?: string;
}

// ============================================================================
// TYPES
// ============================================================================

export interface DetectedField {
  selector: string; // CSS selector to target the element
  label: string; // Human-readable label (e.g. "First Name")
  type: FieldType;
  options?: string[]; // For select/radio/checkbox
  required: boolean;
  currentValue?: string;
  placeholder?: string;
  maxLength?: number;
}

export type FieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'url'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'file' // resume upload
  | 'date'
  | 'number'
  | 'hidden'
  | 'unknown';

export interface FieldFillInstruction {
  selector: string;
  label: string;
  type: FieldType;
  value: string;
  options?: string[]; // for select/radio — actual option value to choose
  isFileUpload?: boolean;
  skipIfFilled?: boolean;
}

export interface FormAnalysis {
  fields: FieldFillInstruction[];
  hasResumeUpload: boolean;
  hasCoverLetterUpload: boolean;
  hasCustomQuestions: boolean;
  estimatedSteps: number;
  submitButtonSelector: string;
  nextButtonSelector?: string;
}

// ============================================================================
// DOM EXTRACTION  (runs inside page.evaluate)
// ============================================================================

export const DOM_EXTRACTION_SCRIPT = `
(function() {
  const fields = [];
  const formEls = document.querySelectorAll(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), ' +
    'select, textarea'
  );

  formEls.forEach((el, idx) => {
    const type = el.tagName === 'SELECT' ? 'select'
                : el.tagName === 'TEXTAREA' ? 'textarea'
                : (el.type || 'text').toLowerCase();

    // Find label
    let label = '';
    const id = el.id;
    if (id) {
      const labelEl = document.querySelector('label[for="' + id + '"]');
      if (labelEl) label = labelEl.textContent.trim();
    }
    if (!label) {
      const parent = el.closest('.form-group, .field, .input-wrapper, [class*="field"], [class*="question"]');
      if (parent) {
        const labelEl = parent.querySelector('label, .label, [class*="label"]');
        if (labelEl) label = labelEl.textContent.trim();
      }
    }
    if (!label && el.placeholder) label = el.placeholder;
    if (!label) label = el.name || el.id || ('Field ' + idx);

    // Generate unique selector
    let selector = '';
    if (el.id) {
      selector = '#' + CSS.escape(el.id);
    } else if (el.name) {
      selector = '[name="' + el.name + '"]';
    } else {
      selector = el.tagName.toLowerCase() + ':nth-of-type(' + (idx + 1) + ')';
    }

    const options = type === 'select'
      ? Array.from(el.options).map(o => o.text.trim()).filter(Boolean)
      : type === 'radio' || type === 'checkbox'
        ? [el.value]
        : undefined;

    fields.push({
      selector,
      label: label.slice(0, 100),
      type,
      options,
      required: el.required || el.getAttribute('aria-required') === 'true',
      currentValue: el.value || '',
      placeholder: el.placeholder || '',
      maxLength: el.maxLength > 0 ? el.maxLength : undefined,
    });
  });

  // Find submit and next buttons
  const submitBtns = Array.from(document.querySelectorAll(
    'button[type="submit"], input[type="submit"], [role="button"]'
  )).filter(el => {
    const text = el.textContent.toLowerCase();
    return text.includes('submit') || text.includes('apply') || text.includes('send');
  });

  const nextBtns = Array.from(document.querySelectorAll(
    'button, [role="button"]'
  )).filter(el => {
    const text = el.textContent.toLowerCase();
    return text.includes('next') || text.includes('continue') || text.includes('proceed');
  });

  return {
    fields,
    submitSelector: submitBtns[0]?.id ? '#' + submitBtns[0].id : 'button[type="submit"]',
    nextSelector: nextBtns[0]?.id ? '#' + nextBtns[0].id : undefined,
    pageTitle: document.title,
    url: window.location.href,
  };
})()
`;

// ============================================================================
// CLAUDE-POWERED FIELD VALUE GENERATION
// ============================================================================

export async function generateFieldValues(
  env: AnalyzerEnv,
  detectedFields: DetectedField[],
  profile: ApplicationProfile,
  screenshotBase64?: string
): Promise<FieldFillInstruction[]> {
  if (detectedFields.length === 0) return [];

  // Build a compact representation of detected fields
  const fieldSummary = detectedFields
    .filter((f) => f.type !== 'hidden')
    .map((f, i) => {
      const opts = f.options?.length ? ` [options: ${f.options.slice(0, 8).join(' | ')}]` : '';
      return `${i + 1}. "${f.label}" (${f.type}${f.required ? ', required' : ''}${opts})`;
    })
    .join('\n');

  const profileSummary = `
Name: ${profile.fullName}
Email: ${profile.email}
Phone: ${profile.phoneFormatted}
Location: ${profile.address}
LinkedIn: ${profile.linkedIn}
GitHub: ${profile.github}
Portfolio: ${profile.portfolio}
Current Title: ${profile.currentTitle || profile.targetJobTitle}
Years Experience: ${profile.yearsOfExperience}
Work Auth: ${profile.authorizedToWork ? 'Authorized' : 'Needs sponsorship'}
Requires Sponsorship: ${profile.requiresSponsorship ? 'Yes' : 'No'}
Top Skills: ${profile.topSkills}
Degree: ${profile.highestDegree} from ${profile.university} (${profile.graduationYear})

Recent Experience:
${profile._rawExperiences
  .slice(0, 3)
  .map((e) => `  - ${e.title} at ${e.company} (${e.startDate}–${e.endDate ?? 'Present'})`)
  .join('\n')}

Summary: ${profile.professionalSummary}
`.trim();

  const prompt = `You are filling out a job application form for: ${profile.targetJobTitle} at a company.

APPLICANT PROFILE:
${profileSummary}

FORM FIELDS DETECTED:
${fieldSummary}

For EACH field, provide the exact value to fill in. Use the applicant's real data.
Rules:
- For EEO/demographic fields (race, gender, disability, veteran): use "I prefer not to answer" / "Decline to self-identify" or the closest option
- For salary: use "Open to discussion" or "Negotiable"
- For "why do you want to work here" or similar custom questions: write a concise 2-3 sentence answer using the job description context
- For file upload fields (resume, cover letter): output the special value "__FILE_UPLOAD__"
- For select fields: output EXACTLY one of the provided options (verbatim)
- For checkbox fields (yes/no): output "true" or "false"
- If a field doesn't apply or is unclear: output "__SKIP__"
- Do NOT fabricate credentials, degrees, or employment that aren't in the profile

Respond with ONLY a JSON array in this exact format (no other text):
[
  {"fieldIndex": 1, "value": "John"},
  {"fieldIndex": 2, "value": "Doe"},
  ...
]`;

  // Note: Fireworks models currently don't support vision; use text-only model
  // If screenshot is provided, log a warning that vision is not supported
  if (screenshotBase64) {
    console.warn('Vision not supported with Fireworks models, using text-only analysis');
  }

  const modelConfig = resolveModelForFeature('job_analysis');
  if (!modelConfig) throw new Error('No model available for job_analysis');

  const response = await generateCompletion(
    {
      model: modelConfig.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      maxTokens: 2000,
      jsonMode: true,
    },
    env
  );

  const text = response.content || '[]';
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return mapFieldsToInstructions(detectedFields, profile);

  let assignments: { fieldIndex: number; value: string }[] = [];
  try {
    assignments = JSON.parse(match[0]);
  } catch {
    return mapFieldsToInstructions(detectedFields, profile);
  }

  const instructions: FieldFillInstruction[] = [];
  const visibleFields = detectedFields.filter((f) => f.type !== 'hidden');

  for (const assignment of assignments) {
    const field = visibleFields[assignment.fieldIndex - 1];
    if (!field || !assignment.value || assignment.value === '__SKIP__') continue;

    instructions.push({
      selector: field.selector,
      label: field.label,
      type: field.type,
      value: assignment.value,
      options: field.options,
      isFileUpload: assignment.value === '__FILE_UPLOAD__',
      skipIfFilled: false,
    });
  }

  return instructions;
}

// ============================================================================
// FAST PATH: Heuristic field mapping (no AI call, covers 80% of forms)
// ============================================================================

export function mapFieldsToInstructions(
  fields: DetectedField[],
  profile: ApplicationProfile
): FieldFillInstruction[] {
  return fields
    .filter((f) => f.type !== 'hidden')
    .map((f): FieldFillInstruction | null => {
      const label = f.label.toLowerCase();
      const value = inferValueFromLabel(label, f.type, f.options ?? [], profile);
      if (!value) return null;
      return {
        selector: f.selector,
        label: f.label,
        type: f.type,
        value,
        options: f.options,
        isFileUpload: value === '__FILE_UPLOAD__',
      };
    })
    .filter((f): f is FieldFillInstruction => f !== null);
}

function inferValueFromLabel(
  label: string,
  type: FieldType,
  options: string[],
  p: ApplicationProfile
): string {
  // File uploads
  if (type === 'file' || label.includes('resume') || label.includes('cv')) return '__FILE_UPLOAD__';
  if (label.includes('cover letter')) return '__FILE_UPLOAD__';

  // Name fields
  if (label === 'name' || label.includes('full name')) return p.fullName;
  if (label.includes('first name') || label === 'first') return p.firstName;
  if (label.includes('last name') || label === 'last') return p.lastName;

  // Contact
  if (label.includes('email')) return p.email;
  if (label.includes('phone') || label.includes('mobile') || label.includes('tel'))
    return p.phoneFormatted;

  // Location
  if (label === 'city') return p.city;
  if (label.includes('state') && type === 'select') return matchOption(p.state, options);
  if (label === 'state') return p.state;
  if (label === 'zip' || label.includes('postal')) return p.zipCode;
  if (label.includes('country') && type === 'select') return matchOption(p.country, options);
  if (label.includes('country')) return p.country;
  if (label.includes('location') || label.includes('address')) return p.address;

  // Online presence
  if (label.includes('linkedin')) return p.linkedIn;
  if (label.includes('github')) return p.github;
  if (label.includes('portfolio') || label.includes('website')) return p.portfolio;

  // Work auth
  if (label.includes('authorized') || label.includes('eligible to work')) {
    return matchBooleanOption(true, options);
  }
  if (label.includes('sponsor') || label.includes('visa')) {
    return matchBooleanOption(false, options);
  }
  if (label.includes('citizen') || label.includes('work authorization')) {
    return matchOption('US Citizen', options) || p.citizenshipStatus;
  }

  // Employment
  if ((label.includes('current') || label.includes('present')) && label.includes('employ')) {
    return matchBooleanOption(p.currentlyEmployed, options);
  }
  if (label.includes('current') && label.includes('title')) return p.currentTitle;
  if (label.includes('current') && label.includes('company')) return p.currentEmployer;

  // Experience
  if (label.includes('year') && (label.includes('experience') || label.includes('exp'))) {
    return matchClosestNumber(p.yearsOfExperience, options) || String(p.yearsOfExperience);
  }

  // Job preferences
  if (label.includes('salary') || label.includes('compensation')) return p.desiredSalary;
  if (label.includes('start date') || label.includes('available')) return p.availableStartDate;
  if (label.includes('type') && (label.includes('job') || label.includes('employ'))) {
    return matchOption('Full-time', options) || p.workType;
  }

  // Education
  if (label.includes('degree') && type === 'select') return matchOption(p.highestDegree, options);
  if (label.includes('degree') || label.includes('education')) return p.highestDegree;
  if (label.includes('university') || label.includes('school') || label.includes('college'))
    return p.university;
  if (label.includes('graduation') || label.includes('grad year')) return p.graduationYear;
  if (label.includes('gpa')) return p.gpa;
  if (label.includes('major') || label.includes('field of study')) return p.degreeField;

  // EEO
  if (label.includes('veteran') || label.includes('military'))
    return matchOption('I prefer not to answer', options) || p.veteranStatus;
  if (label.includes('disability') || label.includes('disabled'))
    return matchOption('I prefer not to answer', options) || p.disabilityStatus;
  if (label.includes('gender') || label.includes('sex'))
    return matchOption('Prefer not to answer', options) || p.gender;
  if (label.includes('ethnicity') || label.includes('race'))
    return matchOption('Prefer not to answer', options) || p.ethnicity;

  // Summary / bio
  if (label.includes('summary') || label.includes('about yourself') || label.includes('bio')) {
    return p.professionalSummary;
  }
  if (label.includes('cover letter')) return p.coverLetter;
  if (label.includes('skill')) return p.topSkills;

  // References
  if (label.includes('reference')) return p.referencesAvailable;

  return '';
}

// ============================================================================
// OPTION MATCHING HELPERS
// ============================================================================

function matchOption(target: string, options: string[]): string {
  if (!options.length) return target;
  const tLow = target.toLowerCase();
  // Exact match
  const exact = options.find((o) => o.toLowerCase() === tLow);
  if (exact) return exact;
  // Contains match
  const contains = options.find(
    (o) => o.toLowerCase().includes(tLow) || tLow.includes(o.toLowerCase())
  );
  if (contains) return contains;
  return '';
}

function matchBooleanOption(value: boolean, options: string[]): string {
  if (!options.length) return value ? 'Yes' : 'No';
  const positive = ['yes', 'true', 'authorized', 'eligible', 'employed'];
  const negative = ['no', 'false', 'not authorized', 'not eligible', 'unemployed'];
  const targets = value ? positive : negative;
  for (const opt of options) {
    if (targets.some((t) => opt.toLowerCase().includes(t))) return opt;
  }
  return options[value ? 0 : 1] ?? options[0];
}

function matchClosestNumber(value: number, options: string[]): string {
  if (!options.length) return '';
  const nums = options
    .map((o) => ({ option: o, num: parseFloat(o.replace(/[^0-9.]/g, '')) }))
    .filter((o) => !isNaN(o.num));
  if (!nums.length) return '';
  const closest = nums.reduce((prev, curr) =>
    Math.abs(curr.num - value) < Math.abs(prev.num - value) ? curr : prev
  );
  return closest.option;
}
