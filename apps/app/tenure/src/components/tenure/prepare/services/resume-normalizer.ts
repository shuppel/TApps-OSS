/**
 * Resume Normalizer - Schema adapter for AI parser output
 *
 * The Fireworks/Claude parser returns legacy shapes (contact.name nested under
 * contact, certifications as plain strings). This module maps them to the
 * canonical ParsedResumeSections schema used by the rest of the app.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  ParsedResumeSections,
  Certification,
  WorkExperience,
  Education,
  Project,
} from '../../../../schemas/tenure/prepare.schema';

/**
 * Parse a date value that may be a string or already a Date.
 * Returns undefined for null/undefined/empty strings or strings that
 * contain relative/keyword placeholders like "present", "current",
 * "ongoing", "now", or "expected".
 */
const INVALID_DATE_WORDS = new Set(['present', 'current', 'ongoing', 'now', 'expected']);

function parseDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? undefined : value;
  }
  if (typeof value === 'string' && value.trim()) {
    const words = value.toLowerCase().match(/\b[a-z]+\b/g) || [];
    if (words.some((w) => INVALID_DATE_WORDS.has(w))) {
      return undefined;
    }
    const d = new Date(value);
    return isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
}

function normalizeExperience(raw: unknown): WorkExperience[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Array<Partial<WorkExperience> & { company: string; title: string }>)
    .filter((e) => !!e.company && !!e.title)
    .map((e) => ({
      id: e.id || crypto.randomUUID(),
      company: e.company,
      title: e.title,
      startDate: parseDate(e.startDate) ?? new Date(),
      endDate: parseDate(e.endDate),
      location: e.location,
      locationType: e.locationType,
      description: e.description || '',
      elaboration: e.elaboration,
      projects: e.projects,
      metrics: e.metrics,
      bulletPoints: e.bulletPoints,
      rawBullets: e.rawBullets,
      skills: e.skills || [],
      achievements: e.achievements || [],
    }));
}

function normalizeEducation(raw: unknown): Education[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Array<Partial<Education> & { institution: string; degree: string; field: string }>)
    .filter((e) => !!e.institution && !!e.degree)
    .map((e) => ({
      id: e.id || crypto.randomUUID(),
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      graduationDate: parseDate(e.graduationDate),
      gpa: e.gpa,
      honors: e.honors,
      activities: e.activities,
    }));
}

function normalizeProjects(raw: unknown): Project[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return (raw as Array<Partial<Project> & { name: string }>)
    .filter((p) => !!p.name)
    .map((p) => ({
      id: p.id || crypto.randomUUID(),
      name: p.name,
      description: p.description || '',
      role: p.role || 'contributor',
      technologies: p.technologies || [],
      startDate: parseDate(p.startDate),
      endDate: parseDate(p.endDate),
      metrics: p.metrics || [],
      highlights: p.highlights || [],
      canShowPublicly: p.canShowPublicly ?? true,
      artifacts: p.artifacts,
      createdAt: p.createdAt instanceof Date ? p.createdAt : new Date(),
      updatedAt: p.updatedAt instanceof Date ? p.updatedAt : new Date(),
    }));
}

function normalizeCertifications(raw: unknown): Certification[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];

  if (typeof raw[0] === 'string') {
    return (raw as string[]).map((name) => ({ id: crypto.randomUUID(), name }));
  }

  return (raw as Array<Partial<Certification> & { name: string }>)
    .filter((c) => !!c.name)
    .map((c) => ({
      id: c.id || crypto.randomUUID(),
      name: c.name,
      body: c.body,
      dateObtained: parseDate(c.dateObtained),
      expirationDate: parseDate(c.expirationDate),
      credentialId: c.credentialId,
      url: c.url,
    }));
}

export function normalizeParsedResume(
  input: Record<string, unknown> | ParsedResumeSections
): ParsedResumeSections {
  const parsed = input as Record<string, unknown>;
  const rawContact = (parsed.contact as Record<string, string>) || {};

  const personalInfo = rawContact.name
    ? { name: rawContact.name, title: (parsed.title as string) || undefined }
    : undefined;

  const contact = {
    email: rawContact.email,
    phone: rawContact.phone,
    address: rawContact.location || rawContact.address,
    linkedin: rawContact.linkedin,
    github: rawContact.github,
    portfolio: rawContact.portfolio,
  };

  const hasContactField = Object.values(contact).some((v) => !!v);

  return {
    summary: (parsed.summary as string) || undefined,
    personalInfo,
    contact: hasContactField ? contact : undefined,
    experience: normalizeExperience(parsed.experience),
    education: normalizeEducation(parsed.education),
    skills: Array.isArray(parsed.skills) ? (parsed.skills as string[]) : [],
    certifications: normalizeCertifications(parsed.certifications),
    projects: normalizeProjects(parsed.projects),
    awards: Array.isArray(parsed.awards) ? (parsed.awards as string[]) : undefined,
    languages: Array.isArray(parsed.languages) ? (parsed.languages as string[]) : undefined,
  };
}
