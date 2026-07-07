/**
 * ATS PDF Renderer
 *
 * Takes structured resume content from POST /api/apply/ats-pdf and renders
 * a clean, ATS-friendly PDF using jsPDF (already installed as a project dep).
 *
 * Design principles:
 * - Single column, left-aligned — maximum ATS parse-ability
 * - No tables, no text boxes, no multi-column layouts
 * - Standard fonts only (Helvetica)
 * - Contact info at top, skills near top for ATS keyword scanning
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { jsPDF } from 'jspdf';
import { logger } from '@shared/auth'

const log = logger.create('Apply:PDFRenderer');

// ============================================================================
// TYPES (matches /api/apply/ats-pdf response.resumeContent)
// ============================================================================

export interface ResumeContent {
  header: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    linkedIn?: string;
  };
  summary?: string;
  experiences: {
    id: string;
    company: string;
    title: string;
    dates: string;
    bullets: string[];
    skills?: string[];
  }[];
  education: {
    institution: string;
    degree: string;
    field?: string;
    graduationDate?: string;
  }[];
  skills: string[];
  certifications?: string[];
}

export interface PDFRenderOptions {
  pageSize?: 'letter' | 'a4';
  margins?: { top: number; bottom: number; left: number; right: number };
  fontSize?: { name: number; section: number; body: number; small: number };
}

// ============================================================================
// RENDERER
// ============================================================================

const DEFAULTS: Required<PDFRenderOptions> = {
  pageSize: 'letter',
  margins: { top: 18, bottom: 18, left: 18, right: 18 },
  fontSize: { name: 18, section: 11, body: 10, small: 9 },
};

export function renderATSPDF(content: ResumeContent, options: PDFRenderOptions = {}): jsPDF {
  const opts = { ...DEFAULTS, ...options };
  const m = opts.margins;
  const fs = opts.fontSize;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: opts.pageSize,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const usableW = pageW - m.left - m.right;
  let y = m.top;

  // ---- Helpers ----
  const checkPageBreak = (neededMM: number) => {
    const pageH = doc.internal.pageSize.getHeight();
    if (y + neededMM > pageH - m.bottom) {
      doc.addPage();
      y = m.top;
    }
  };

  const sectionHeader = (title: string) => {
    checkPageBreak(10);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fs.section);
    doc.text(title.toUpperCase(), m.left, y);
    y += 1;
    // Ruled line
    doc.setLineWidth(0.4);
    doc.line(m.left, y, m.left + usableW, y);
    y += 4;
  };

  const bodyText = (text: string, indent = 0, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fs.body);
    const lines = doc.splitTextToSize(text, usableW - indent);
    checkPageBreak(lines.length * 4.5);
    doc.text(lines, m.left + indent, y);
    y += lines.length * 4.5;
  };

  const smallText = (text: string, indent = 0) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fs.small);
    const lines = doc.splitTextToSize(text, usableW - indent);
    checkPageBreak(lines.length * 4);
    doc.text(lines, m.left + indent, y);
    y += lines.length * 4;
  };

  // =========================================================================
  // HEADER — Name + Contact
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(fs.name);
  doc.text(content.header.fullName, m.left, y);
  y += 7;

  // Contact line
  const contactParts = [
    content.header.email,
    content.header.phone,
    content.header.location,
    content.header.linkedIn,
  ].filter(Boolean);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fs.small);
  const contactLine = contactParts.join('  |  ');
  doc.text(doc.splitTextToSize(contactLine, usableW), m.left, y);
  y += 5;

  // =========================================================================
  // SUMMARY
  // =========================================================================
  if (content.summary) {
    sectionHeader('Summary');
    bodyText(content.summary);
  }

  // =========================================================================
  // SKILLS — near top for ATS keyword scanning
  // =========================================================================
  if (content.skills.length > 0) {
    sectionHeader('Skills');
    // Group into rows of ~8 for readability
    const skillRows: string[][] = [];
    for (let i = 0; i < content.skills.length; i += 8) {
      skillRows.push(content.skills.slice(i, i + 8));
    }
    for (const row of skillRows) {
      smallText(row.join('  •  '));
    }
  }

  // =========================================================================
  // EXPERIENCE
  // =========================================================================
  if (content.experiences.length > 0) {
    sectionHeader('Experience');

    for (const exp of content.experiences) {
      checkPageBreak(12);

      // Title | Company
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fs.body);
      doc.text(exp.title, m.left, y);

      // Dates right-aligned
      doc.setFont('helvetica', 'normal');
      const dateW = doc.getTextWidth(exp.dates);
      doc.text(exp.dates, m.left + usableW - dateW, y);
      y += 4.5;

      // Company
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(fs.small);
      doc.text(exp.company, m.left, y);
      y += 4;

      // Bullets
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fs.body);
      for (const bullet of exp.bullets) {
        const bulletText = `• ${bullet}`;
        const lines = doc.splitTextToSize(bulletText, usableW - 4);
        checkPageBreak(lines.length * 4.5);
        doc.text(lines, m.left + 4, y);
        y += lines.length * 4.5;
      }

      y += 2; // gap between experiences
    }
  }

  // =========================================================================
  // EDUCATION
  // =========================================================================
  if (content.education.length > 0) {
    sectionHeader('Education');

    for (const edu of content.education) {
      checkPageBreak(10);
      const degreeStr = edu.field ? `${edu.degree} — ${edu.field}` : edu.degree;
      bodyText(degreeStr, 0, true);

      const institutionLine = edu.graduationDate
        ? `${edu.institution}  |  ${edu.graduationDate}`
        : edu.institution;
      smallText(institutionLine);
      y += 1;
    }
  }

  // =========================================================================
  // CERTIFICATIONS
  // =========================================================================
  if (content.certifications && content.certifications.length > 0) {
    sectionHeader('Certifications');
    for (const cert of content.certifications) {
      bodyText(`• ${cert}`, 4);
    }
  }

  log.info('PDF rendered', {
    name: content.header.fullName,
    pages: doc.getNumberOfPages(),
    experiences: content.experiences.length,
  });

  return doc;
}

// ============================================================================
// DOWNLOAD TRIGGER
// ============================================================================

/**
 * Render and immediately download the PDF in the browser.
 */
export function downloadATSPDF(
  content: ResumeContent,
  filename?: string,
  options?: PDFRenderOptions
): void {
  const doc = renderATSPDF(content, options);
  const safeName = (filename || `${content.header.fullName.replace(/\s+/g, '_')}_Resume`).replace(
    /[^a-zA-Z0-9_-]/g,
    ''
  );
  doc.save(`${safeName}.pdf`);
}

/**
 * Render to a Blob URL for preview in an <iframe> or new tab.
 */
export function previewATSPDF(content: ResumeContent, options?: PDFRenderOptions): string {
  const doc = renderATSPDF(content, options);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
