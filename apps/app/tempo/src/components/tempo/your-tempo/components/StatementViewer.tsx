/**
 * StatementViewer Component
 *
 * A wrapper component that displays the DebriefStatement with action controls:
 * - Back button to return to list
 * - Edit button to open DebriefModal
 * - Print button for browser print
 * - Download PDF button
 *
 * Handles loading session data and managing view state.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, onMount } from 'solid-js';
import { ArrowLeft, PencilSimple, Printer, FilePdf, Spinner, Warning } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { logger } from '@shared/auth';
import { YourTempoStorageService } from '../services/your-tempo-storage.service';
import { sessionStorage, type StoredSession } from '../../lib/sessionStorage';
import { DebriefStatement, type SessionDataForStatement } from './DebriefStatement';
import { DebriefModal } from './DebriefModal';
import { useStatementPDF, generateStatementFilename } from '../hooks/useStatementPDF';
import type { SessionDebrief } from '../types';

const log = logger.create('StatementViewer');

// ============================================================================
// TYPES
// ============================================================================

export interface StatementViewerProps {
  /** Session date of the debrief to display */
  sessionDate: string;
  /** Callback when back button is clicked */
  onBack: () => void;
  /** Optional callback after edit is saved */
  onSaved?: () => void;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const StatementViewer: Component<StatementViewerProps> = (props) => {
  // State
  const [debrief, setDebrief] = createSignal<SessionDebrief | null>(null);
  const [sessionData, setSessionData] = createSignal<SessionDataForStatement | undefined>();
  const [isLoading, setIsLoading] = createSignal(true);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [showEditModal, setShowEditModal] = createSignal(false);

  // PDF generation
  const {
    generatePDF,
    isGenerating,
    error: pdfError,
  } = useStatementPDF({
    paperSize: 'letter',
    quality: 0.95,
    scale: 2,
  });

  // Ref for statement element

  let statementRef: HTMLElement | undefined;

  // Load data on mount
  onMount(() => {
    loadData();
  });

  const loadData = async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      // Load debrief
      const loadedDebrief = YourTempoStorageService.getDebrief(props.sessionDate);
      if (!loadedDebrief) {
        setLoadError('Debrief not found');
        return;
      }
      setDebrief(loadedDebrief);

      // Try to load session data for additional context
      const session = await sessionStorage.getSession(props.sessionDate);
      if (session) {
        setSessionData(extractSessionData(session));
      }

      log.info('Loaded statement data', { sessionDate: props.sessionDate });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load debrief';
      log.error('Failed to load statement data', err);
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Extract session data for statement
  const extractSessionData = (session: StoredSession): SessionDataForStatement => {
    let totalFocusTime = 0;
    let totalBreakTime = 0;
    let completedTasks = 0;
    let totalTasks = 0;
    let completedStoryBlocks = 0;
    const totalStoryBlocks = session.storyBlocks?.length || 0;

    // Rich focus block data
    const focusBlocks: Array<{
      title: string;
      plannedDuration: number;
      actualDuration: number;
      completed: boolean;
      tasks: Array<{ title: string; duration: number; completed: boolean }>;
      completedTaskCount: number;
      totalTaskCount: number;
    }> = [];

    // Legacy storyBlocks for backward compatibility
    const storyBlocks: Array<{
      title: string;
      tasks: Array<{ title: string; duration: number; completed: boolean }>;
    }> = [];

    if (session.storyBlocks) {
      for (const block of session.storyBlocks) {
        const blockTasks: Array<{ title: string; duration: number; completed: boolean }> = [];
        let blockCompleted = true;
        let blockPlannedDuration = 0;
        let blockActualDuration = 0;
        let blockCompletedTasks = 0;
        let blockTotalTasks = 0;

        for (const timeBox of block.timeBoxes || []) {
          if (timeBox.type === 'work') {
            const timeBoxDuration = timeBox.duration || 0;
            blockPlannedDuration += timeBoxDuration;
            totalFocusTime += timeBoxDuration * 60; // Convert minutes to seconds

            // If timebox completed, count its full duration as actual
            if (timeBox.status === 'completed') {
              blockActualDuration += timeBoxDuration;
            } else if (timeBox.status === 'in-progress') {
              // Partial credit for in-progress (estimate half)
              blockActualDuration += Math.round(timeBoxDuration * 0.5);
              blockCompleted = false;
            } else {
              blockCompleted = false;
            }

            for (const task of timeBox.tasks || []) {
              totalTasks++;
              blockTotalTasks++;
              const taskCompleted = task.status === 'completed';
              if (taskCompleted) {
                completedTasks++;
                blockCompletedTasks++;
              }

              blockTasks.push({
                title: task.title || 'Unnamed Task',
                duration: timeBoxDuration,
                completed: taskCompleted,
              });
            }
          } else if (timeBox.type === 'short-break' || timeBox.type === 'long-break') {
            totalBreakTime += (timeBox.duration || 0) * 60; // Convert to seconds
          }
        }

        if (blockCompleted && block.timeBoxes?.some((tb) => tb.type === 'work')) {
          completedStoryBlocks++;
        }

        // Only add blocks that have work content
        if (blockTasks.length > 0 || blockPlannedDuration > 0) {
          focusBlocks.push({
            title: block.title || 'Focus Block',
            plannedDuration: blockPlannedDuration,
            actualDuration: blockActualDuration,
            completed: blockCompleted,
            tasks: blockTasks,
            completedTaskCount: blockCompletedTasks,
            totalTaskCount: blockTotalTasks,
          });

          storyBlocks.push({
            title: block.title || 'Focus Block',
            tasks: blockTasks,
          });
        }
      }
    }

    return {
      totalFocusTime,
      totalBreakTime,
      completedTasks,
      totalTasks,
      completedStoryBlocks,
      totalStoryBlocks,
      focusBlocks,
      storyBlocks,
      startTime: session.startTime,
      endTime: session.endTime,
    };
  };

  // Handle print
  const handlePrint = () => {
    window.print();
  };

  // Handle PDF download
  const handleDownloadPDF = async () => {
    if (!statementRef || !debrief()) return;

    try {
      const filename = generateStatementFilename(props.sessionDate);
      await generatePDF(statementRef, filename);
    } catch (err) {
      log.error('PDF download failed', err);
    }
  };

  // Handle edit modal close
  const handleEditClose = () => {
    setShowEditModal(false);
    // Reload data to reflect any changes
    loadData();
    props.onSaved?.();
  };

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
      {/* Action Bar */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '12px 0',
          'border-bottom': `1px solid ${tempoDesign.colors.border}`,
        }}
      >
        <Button variant="ghost" onClick={props.onBack}>
          <ArrowLeft size={16} style={{ 'margin-right': '8px' }} />
          Back
        </Button>

        <div style={{ display: 'flex', gap: '8px' }}>
          <Button variant="outline" onClick={() => setShowEditModal(true)} disabled={!debrief()}>
            <PencilSimple size={16} style={{ 'margin-right': '6px' }} />
            Edit
          </Button>

          <Button variant="outline" onClick={handlePrint} disabled={!debrief()}>
            <Printer size={16} style={{ 'margin-right': '6px' }} />
            Print
          </Button>

          <Button onClick={handleDownloadPDF} disabled={!debrief() || isGenerating()}>
            <Show
              when={isGenerating()}
              fallback={<FilePdf size={16} style={{ 'margin-right': '6px' }} />}
            >
              <Spinner
                size={16}
                style={{ 'margin-right': '6px', animation: 'spin 1s linear infinite' }}
              />
            </Show>
            {isGenerating() ? 'Generating...' : 'Download PDF'}
          </Button>
        </div>
      </div>

      {/* PDF Error */}
      <Show when={pdfError()}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            padding: '12px 16px',
            background: `${tempoDesign.colors.destructive}15`,
            border: `1px solid ${tempoDesign.colors.destructive}40`,
            'border-radius': tempoDesign.radius.md,
            color: tempoDesign.colors.destructive,
            'font-size': tempoDesign.typography.sizes.sm,
          }}
        >
          <Warning size={16} />
          {pdfError()}
        </div>
      </Show>

      {/* Loading State */}
      <Show when={isLoading()}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '80px',
            gap: '16px',
          }}
        >
          <Spinner
            size={32}
            color={tempoDesign.colors.primary}
            style={{ animation: 'spin 1s linear infinite' }}
          />
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            Loading statement...
          </span>
        </div>
      </Show>

      {/* Error State */}
      <Show when={loadError()}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '80px',
            gap: '16px',
          }}
        >
          <Warning size={48} color={tempoDesign.colors.destructive} />
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.md,
              color: tempoDesign.colors.destructive,
              'font-weight': tempoDesign.typography.weights.medium,
            }}
          >
            {loadError()}
          </span>
          <Button variant="outline" onClick={props.onBack}>
            Go Back
          </Button>
        </div>
      </Show>

      {/* Statement Content */}
      <Show when={!isLoading() && !loadError() && debrief()}>
        <div
          style={{
            background: tempoDesign.colors.muted,
            padding: '24px',
            'border-radius': tempoDesign.radius.lg,
            'box-shadow': tempoDesign.shadows.lg,
          }}
        >
          <DebriefStatement
            ref={(el) => (statementRef = el)}
            debrief={debrief()!}
            sessionData={sessionData()}
          />
        </div>
      </Show>

      {/* Edit Modal */}
      <Show when={showEditModal() && debrief()}>
        <DebriefModal
          isOpen={showEditModal()}
          sessionDate={props.sessionDate}
          onClose={handleEditClose}
          sessionMetrics={debrief()!.sessionMetrics}
        />
      </Show>

      {/* Print-only styles */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        @media print {
          body * {
            visibility: hidden;
          }
          
          [data-statement-content], [data-statement-content] * {
            visibility: visible;
          }
          
          [data-statement-content] {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
};

export default StatementViewer;
