/**
 * useStatementPDF Hook
 *
 * Provides PDF generation capabilities for debrief statements using
 * html2canvas and jsPDF with dynamic imports for code splitting.
 *
 * Features:
 * - Dynamic import of heavy dependencies (html2canvas, jsPDF)
 * - Configurable paper size (A4, Letter)
 * - Section-based pagination (prevents text cutting at page boundaries)
 * - Loading state management
 * - Error handling
 * - Filename generation based on session date
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal } from 'solid-js';
import { logger } from '@shared/auth';

const log = logger.create('useStatementPDF');

// ============================================================================
// TYPES
// ============================================================================

export type PaperSize = 'a4' | 'letter';

export interface UseStatementPDFOptions {
  /** Paper size for PDF generation */
  paperSize?: PaperSize;
  /** Quality of the canvas capture (0-1) */
  quality?: number;
  /** Scale factor for higher resolution */
  scale?: number;
}

export interface UseStatementPDFReturn {
  /** Generate PDF from an HTML element */

  generatePDF: (element: HTMLElement, filename?: string) => Promise<void>;
  /** Whether PDF is currently being generated */
  isGenerating: () => boolean;
  /** Error message if generation failed */
  error: () => string | null;
  /** Clear any error state */
  clearError: () => void;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const PAPER_DIMENSIONS: Record<PaperSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 }, // mm
  letter: { width: 216, height: 279 }, // mm (8.5 x 11 inches)
};

// Margins in mm
const PAGE_MARGIN = {
  top: 0, // No top margin for first section (header has its own padding)
  bottom: 10,
  betweenPages: 5, // Top margin for continuation pages
};

// ============================================================================
// HOOK
// ============================================================================

export function useStatementPDF(options: UseStatementPDFOptions = {}): UseStatementPDFReturn {
  const { paperSize = 'letter', quality = 0.92, scale = 2 } = options;

  const [isGenerating, setIsGenerating] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const clearError = () => setError(null);

  const generatePDF = async (element: HTMLElement, filename?: string): Promise<void> => {
    setIsGenerating(true);
    setError(null);

    try {
      // Dynamic import of dependencies
      const [html2canvasModule, jsPDFModule] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const html2canvas = html2canvasModule.default;
      const jsPDF = jsPDFModule.default;

      log.info('Starting section-based PDF generation', { paperSize, quality, scale });

      // Get paper dimensions
      const dimensions = PAPER_DIMENSIONS[paperSize];
      const pageWidthMm = dimensions.width;
      const pageHeightMm = dimensions.height;
      const usableHeight = pageHeightMm - PAGE_MARGIN.bottom;

      // Create PDF
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: paperSize,
      });

      // Find all sections marked for PDF pagination
      const sections = element.querySelectorAll('[data-pdf-section]');

      if (sections.length === 0) {
        // Fallback: if no sections marked, treat entire element as one section
        log.warn('No data-pdf-section elements found, using fallback single-section approach');
        const canvas = await html2canvas(element, {
          scale,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
        });

        const imgWidth = pageWidthMm;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        const imgData = canvas.toDataURL('image/jpeg', quality);
        pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
      } else {
        // Section-based rendering
        let currentY = PAGE_MARGIN.top;
        let isFirstSection = true;

        for (let i = 0; i < sections.length; i++) {
          const section = sections[i] as HTMLElement;

          // Render this section to canvas
          const canvas = await html2canvas(section, {
            scale,
            useCORS: true,
            allowTaint: true,
            backgroundColor: null, // Preserve section's own background
            logging: false,
          });

          // Calculate section dimensions in mm
          const sectionWidthPx = canvas.width;
          const sectionHeightPx = canvas.height;
          const sectionWidthMm = pageWidthMm;
          const sectionHeightMm = (sectionHeightPx * sectionWidthMm) / sectionWidthPx;

          // Check if section fits on current page
          const spaceAvailable = usableHeight - currentY;

          if (sectionHeightMm > spaceAvailable && !isFirstSection) {
            // Section doesn't fit - start a new page
            pdf.addPage();
            currentY = PAGE_MARGIN.betweenPages;
            log.debug(`Section ${i} moved to new page`, { sectionHeightMm, spaceAvailable });
          }

          // Handle sections taller than a page (rare edge case)
          if (sectionHeightMm > usableHeight - PAGE_MARGIN.betweenPages) {
            log.warn(`Section ${i} is taller than a page, may be clipped`, {
              sectionHeightMm,
              usableHeight,
            });
          }

          // Add section image to PDF
          const imgData = canvas.toDataURL('image/jpeg', quality);
          pdf.addImage(imgData, 'JPEG', 0, currentY, sectionWidthMm, sectionHeightMm);

          // Update Y position for next section
          currentY += sectionHeightMm;
          isFirstSection = false;

          log.debug(`Added section ${i}`, {
            sectionHeightMm,
            currentY,
            pageHeightMm,
            sectionName: section.getAttribute('data-pdf-section'),
          });
        }
      }

      // Generate filename
      const finalFilename = filename || `tempo-statement-${Date.now()}.pdf`;

      // Save the PDF
      pdf.save(finalFilename);

      log.info('PDF generated successfully', { filename: finalFilename });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate PDF';
      log.error('PDF generation failed', err);
      setError(message);
      throw err;
    } finally {
      setIsGenerating(false);
    }
  };

  return {
    generatePDF,
    isGenerating,
    error,
    clearError,
  };
}

/**
 * Generate a filename for a statement PDF based on session date
 */
export function generateStatementFilename(sessionDate: string): string {
  const datePart = sessionDate.replace(/-/g, '');
  return `tempo-statement-${datePart}.pdf`;
}

export default useStatementPDF;
