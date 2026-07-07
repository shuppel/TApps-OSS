/**
 * BrainDump Component - S-Tier Design
 *
 * A focused, distraction-free task entry experience.
 * Type your thoughts with @mentions and #tags in plain text,
 * AI organizes them into work blocks with tags/mentions displayed.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, createMemo, Show, For } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { Button } from '../../ui/button';
import { LedgerMentionInput } from '../../shared/components/LedgerMentionInput';
import {
  CircleDashed,
  Tray,
  ArrowSquareIn,
  Brain,
  Lightning,
  X,
  Microphone,
  CalendarCheck,
  At,
  Hash,
} from 'phosphor-solid';
import { useBrainDump } from '../hooks/useBrainDump';
import type { ProcessedStory } from '../../lib/types';
import { tempoDesign } from '../../theme/tempo-design';
import { useTempoAIAccess } from '../../hooks/useTempoAIAccess';
import { Paywall } from '../../../common/Paywall';
import { QueuePickerModal } from '../../queue/components/QueuePickerModal';
import type { QueueTask } from '../../queue/types';
import { extractMentions, extractTagNames } from '../../your-tempo/utils/extraction';
import { TruncatedText } from '../../ui/truncated-text';
import {
  injectAuroraStyles,
  auroraBackgroundStyle,
  floatingOrbStyle,
  contentWrapperStyle,
} from '../../ui/aurora-effects';
import { VoiceInputOverlay } from './VoiceInputOverlay';
import { FirefoxVoiceNotice } from './FirefoxVoiceNotice';
import { isSpeechRecognitionSupported } from '../../your-tempo';
import { EventCard } from './EventCard';
import { WorkBlockCard } from './WorkBlockCard';
import { ResolveMentionsModal } from './ResolveMentionsModal';
import { QueueService } from '../../queue/services/queue.service';
import { useOnboarding, PremiumTeaser, ContextualHint, TEMPO_STEPS } from '../../onboarding';
import { logger } from '@shared/auth';

const log = logger.create('BrainDump');

interface BrainDumpProps {
  onTasksProcessed?: (stories: ProcessedStory[]) => void;
  onOpenSettings?: () => void;
}

export const BrainDump = (props: BrainDumpProps) => {
  const navigate = useNavigate();
  const isMobile = useMobile();

  const {
    tasks,
    setTasks,
    processedStories,
    processedEvents,
    editedDurations,
    isInputLocked,
    isProcessing,
    isCreatingSession,
    isSendingToQueue,
    processingStep,
    processTasks,
    handleCreateSession,
    handleSendToQueue,
    handleDurationChange,
    handleRetry,
    removeEvent,
    updateEvent,
    updateTask,
    removeTask,
    removeStory,
    updateStory,
    unresolvedMentions,
    showMentionResolver,
    setShowMentionResolver,
  } = useBrainDump({
    onTasksProcessed: props.onTasksProcessed,
    onSessionCreated: (sessionDate) => navigate({ to: `/tempo/sessions/${sessionDate}` }),
  });

  const { requireAccess, showPaywall, setShowPaywall, canUseAI } = useTempoAIAccess();
  const onboarding = useOnboarding();
  const [showQueuePicker, setShowQueuePicker] = createSignal(false);
  const [expandedBlocks, setExpandedBlocks] = createSignal<Set<string>>(new Set());
  const [showVoiceOverlay, setShowVoiceOverlay] = createSignal(false);
  const voiceSupported = isSpeechRecognitionSupported();

  createEffect(() => injectAuroraStyles());

  const stats = createMemo(() => {
    const stories = processedStories();
    const events = processedEvents();
    const totalDuration = stories.reduce(
      (sum, s) => sum + (editedDurations()[s.title] || s.estimatedDuration),
      0
    );
    const taskCount = stories.reduce((sum, s) => sum + s.tasks.length, 0);
    const frogCount = stories.reduce((sum, s) => sum + s.tasks.filter((t) => t.isFrog).length, 0);
    return {
      blockCount: stories.length,
      taskCount,
      totalDuration,
      frogCount,
      eventCount: events.length,
    };
  });

  const formatDuration = (minutes: number): string => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const handlePullFromQueue = (queueTasks: QueueTask[]) => {
    const taskLines = queueTasks
      .map((t) => {
        let line = t.title;
        if (t.duration) line += ` - ${t.duration}m`;
        if (t.isFrog) line += ' FROG';
        return line;
      })
      .join('\n');
    const current = tasks();
    setTasks(current ? current + '\n' + taskLines : taskLines);
  };

  const handleVoiceResult = (transcript: string) => {
    const current = tasks().trimEnd();
    setTasks(current ? current + '\n\n' + transcript : transcript);
  };

  const handleVoiceClick = () => {
    requireAccess(() => setShowVoiceOverlay(true), { showPaywallModal: true });
  };

  const toggleBlock = (title: string) => {
    const current = expandedBlocks();
    const next = new Set(current);
    if (next.has(title)) next.delete(title);
    else next.add(title);
    setExpandedBlocks(next);
  };

  // Extract pre-resolved mentions from @[Name](id) format
  const getAllInputMentions = createMemo(() => {
    const text = tasks();
    if (!text) return [];
    return extractMentions(text);
  });

  // Extract tags from #tagname format
  const getAllInputTags = createMemo(() => {
    const text = tasks();
    if (!text) return [];
    return extractTagNames(text);
  });

  return (
    <>
      <div
        style={{ display: 'flex', 'flex-direction': 'column', gap: '24px', position: 'relative' }}
      >
        <div style={auroraBackgroundStyle} />
        <div style={floatingOrbStyle} />

        <div style={contentWrapperStyle}>
          {/* Header */}
          <div
            style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}
          >
            <div>
              {/* Title hidden on mobile - shown in header breadcrumb instead */}
              <Show when={!isMobile()}>
                <h1
                  style={{
                    'font-size': '24px',
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                    'letter-spacing': '-0.02em',
                  }}
                >
                  Braindump
                </h1>
              </Show>
              <p
                style={{
                  'font-size': '14px',
                  color: tempoDesign.colors.mutedForeground,
                  margin: '4px 0 0 0',
                }}
              >
                <Show
                  when={stats().blockCount > 0 || stats().eventCount > 0}
                  fallback="Type tasks with #tags, AI organizes them. Meetings are auto-detected!"
                >
                  {stats().blockCount} blocks, {stats().taskCount} tasks,{' '}
                  {formatDuration(stats().totalDuration)}
                  <Show when={stats().eventCount > 0}>
                    <span style={{ color: '#EC4899', 'margin-left': '8px' }}>
                      {stats().eventCount} event{stats().eventCount > 1 ? 's' : ''}
                    </span>
                  </Show>
                  <Show when={stats().frogCount > 0}>
                    <span style={{ color: tempoDesign.colors.frog, 'margin-left': '8px' }}>
                      {stats().frogCount} frog{stats().frogCount > 1 ? 's' : ''}
                    </span>
                  </Show>
                </Show>
              </p>
            </div>

            <div data-onboarding-id="tempo-brain-dump-pull-queue">
              <Button
                variant="ghost"
                onClick={() => setShowQueuePicker(true)}
                disabled={isInputLocked()}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <ArrowSquareIn size={16} />
                Pull from Queue
              </Button>
            </div>
          </div>

          {/* Onboarding: Premium teaser for free users on first visit - Hidden on mobile */}
          <Show
            when={
              !isMobile() &&
              !canUseAI() &&
              onboarding?.isActive() &&
              !onboarding?.isStepDone(TEMPO_STEPS.BRAIN_DUMP_PREMIUM)
            }
          >
            <PremiumTeaser
              title="AI Brain Dump"
              description="Voice or text — dump everything on your mind and AI turns it into organized tasks with priorities, durations, and tags."
              valueProposition="Stop spending time organizing. Speak naturally, and Tempo sorts it for you."
              ctaLabel="Unlock AI Features"
              secondaryLabel="Maybe Later"
              onUnlock={() => setShowPaywall(true)}
              onDismiss={() => onboarding?.dismissStep(TEMPO_STEPS.BRAIN_DUMP_PREMIUM)}
            />
          </Show>

          {/* Onboarding: First-visit hint for premium users - Hidden on mobile */}
          <Show
            when={
              !isMobile() &&
              canUseAI() &&
              onboarding?.isActive() &&
              !onboarding?.isStepDone(TEMPO_STEPS.BRAIN_DUMP_INTRO)
            }
          >
            <ContextualHint
              title="Brain Dump"
              description="Type or speak everything on your mind. AI organizes your thoughts into tasks, events, and stories. Just dump — let the machine do the sorting."
              icon={() => () => (
                <Brain size={28} weight="duotone" color={tempoDesign.colors.primary} />
              )}
              onDismiss={() => onboarding?.dismissStep(TEMPO_STEPS.BRAIN_DUMP_INTRO)}
              showSkipAll={true}
              onSkipAll={() => onboarding?.skipAll()}
            />
          </Show>

          {/* Input Area */}
          <div
            data-onboarding-id="tempo-brain-dump-input"
            style={{
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': '16px',
              overflow: 'hidden',
            }}
          >
            <LedgerMentionInput
              placeholder={`What's on your mind?

Examples:
  Review PR for auth feature - 30m FROG
  Update #documentation for API - 1h
  Send status email to @John - by 3pm
  Research competitor pricing #research
  Team standup meeting - by 10am`}
              value={tasks()}
              onChange={(value) => !isInputLocked() && setTasks(value)}
              disabled={isInputLocked()}
              minHeight="180px"
              maxHeight="400px"
              enableTagMentions={true}
              resizable={true}
              usePortal={true}
            />

            {/* Action Bar */}
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': 'center',
                padding: '12px 20px',
                'border-top': `1px solid ${tempoDesign.colors.border}`,
                background: tempoDesign.colors.secondary,
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                <Show when={voiceSupported}>
                  <div data-onboarding-id="tempo-brain-dump-voice">
                    <Button
                      variant="outline"
                      onClick={handleVoiceClick}
                      disabled={isInputLocked()}
                      title="Dictate your tasks by voice"
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '6px',
                        color: tempoDesign.colors.primary,
                        'border-color': `${tempoDesign.colors.primary}40`,
                      }}
                    >
                      <Microphone size={16} weight="fill" />
                      Voice
                    </Button>
                  </div>
                </Show>
                <FirefoxVoiceNotice />
              </div>

              <div
                data-onboarding-id="tempo-brain-dump-analyze"
                style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}
              >
                <Button
                  onClick={() =>
                    requireAccess(() => processTasks(false), { showPaywallModal: true })
                  }
                  disabled={!tasks().trim() || isProcessing() || isInputLocked()}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'min-width': '120px',
                  }}
                >
                  <Show
                    when={isProcessing()}
                    fallback={
                      <>
                        <Brain size={16} weight="duotone" />
                        Analyze
                      </>
                    }
                  >
                    <CircleDashed size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    Analyzing...
                  </Show>
                </Button>
              </div>
            </div>
          </div>

          {/* Results */}
          <Show when={processedStories().length > 0 || processedEvents().length > 0}>
            <div data-onboarding-id="tempo-brain-dump-results" style={{ 'margin-top': '8px' }}>
              {/* Detected Mentions & Tags - Two separate rows */}
              <Show when={getAllInputMentions().length > 0 || getAllInputTags().length > 0}>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: '8px',
                    'margin-bottom': '16px',
                    padding: '12px 14px',
                    background: `${tempoDesign.colors.primary}08`,
                    'border-radius': '8px',
                    border: `1px solid ${tempoDesign.colors.primary}15`,
                  }}
                >
                  {/* Mentions Row */}
                  <Show when={getAllInputMentions().length > 0}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        'flex-wrap': 'wrap',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '4px',
                          'font-size': '11px',
                          'font-weight': '600',
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.05em',
                          'min-width': '80px',
                        }}
                      >
                        <At size={12} weight="bold" />
                        Mentioned
                      </span>
                      <div style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap' }}>
                        <For each={getAllInputMentions()}>
                          {(mention) => (
                            <span
                              style={{
                                display: 'inline-flex',
                                'align-items': 'center',
                                'font-size': '12px',
                                'font-weight': '600',
                                color: tempoDesign.colors.primary,
                                background: `${tempoDesign.colors.primary}15`,
                                padding: '4px 10px',
                                'border-radius': '12px',
                              }}
                            >
                              @<TruncatedText text={mention.name} maxLength={18} />
                            </span>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>

                  {/* Tags Row */}
                  <Show when={getAllInputTags().length > 0}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        'flex-wrap': 'wrap',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '4px',
                          'font-size': '11px',
                          'font-weight': '600',
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.05em',
                          'min-width': '80px',
                        }}
                      >
                        <Hash size={12} weight="bold" />
                        Tags
                      </span>
                      <div style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap' }}>
                        <For each={getAllInputTags()}>
                          {(tag) => (
                            <span
                              style={{
                                display: 'inline-flex',
                                'align-items': 'center',
                                'font-size': '12px',
                                'font-weight': '600',
                                color: '#6B7280',
                                background: 'rgba(107, 114, 128, 0.15)',
                                padding: '4px 10px',
                                'border-radius': '12px',
                              }}
                            >
                              #<TruncatedText text={tag} maxLength={18} />
                            </span>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>
                </div>
              </Show>

              {/* Results Header */}
              <div
                style={{
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'center',
                  'margin-bottom': '16px',
                }}
              >
                <h2
                  style={{
                    'font-size': '14px',
                    'font-weight': '600',
                    color: tempoDesign.colors.mutedForeground,
                    margin: 0,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                  }}
                >
                  <Show when={processedStories().length > 0} fallback="Calendar Events">
                    Work Blocks
                  </Show>
                </h2>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRetry}
                    style={{ color: tempoDesign.colors.mutedForeground }}
                  >
                    <X size={14} style={{ 'margin-right': '4px' }} />
                    Clear
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendToQueue}
                    disabled={isSendingToQueue() || isCreatingSession()}
                  >
                    <Show
                      when={isSendingToQueue()}
                      fallback={
                        <>
                          <Tray size={14} style={{ 'margin-right': '6px' }} />
                          To Queue
                        </>
                      }
                    >
                      <CircleDashed
                        size={14}
                        style={{ animation: 'spin 1s linear infinite', 'margin-right': '6px' }}
                      />
                      Adding...
                    </Show>
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleCreateSession}
                    disabled={isCreatingSession() || isSendingToQueue()}
                    style={{ background: tempoDesign.colors.primary, color: '#FFFFFF' }}
                  >
                    <Show
                      when={isCreatingSession()}
                      fallback={
                        <>
                          <Lightning size={14} weight="fill" style={{ 'margin-right': '6px' }} />
                          Create Session
                        </>
                      }
                    >
                      <CircleDashed
                        size={14}
                        style={{ animation: 'spin 1s linear infinite', 'margin-right': '6px' }}
                      />
                      {processingStep() || 'Creating...'}
                    </Show>
                  </Button>
                </div>
              </div>

              {/* Calendar Events */}
              <Show when={processedEvents().length > 0}>
                <div style={{ 'margin-bottom': '24px' }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '12px',
                    }}
                  >
                    <CalendarCheck size={16} color="#EC4899" weight="duotone" />
                    <h3
                      style={{
                        'font-size': '14px',
                        'font-weight': '600',
                        color: tempoDesign.colors.mutedForeground,
                        margin: 0,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.05em',
                      }}
                    >
                      Calendar Events
                    </h3>
                    <span
                      style={{
                        'font-size': '11px',
                        padding: '2px 8px',
                        background: 'rgba(236, 72, 153, 0.15)',
                        'border-radius': '10px',
                        color: '#EC4899',
                      }}
                    >
                      Will be added to Ledger
                    </span>
                  </div>

                  <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
                    <For each={processedEvents()}>
                      {(event) => (
                        <EventCard
                          event={event}
                          onSave={(data) =>
                            updateEvent(event.id, {
                              title: data.title,
                              date: data.date,
                              time: data.time || undefined,
                              durationMinutes: data.durationMinutes,
                              location: data.location || undefined,
                              isVirtual: data.isVirtual,
                            })
                          }
                          onRemove={() => removeEvent(event.id)}
                        />
                      )}
                    </For>
                  </div>
                </div>
              </Show>

              {/* Work Blocks */}
              <Show when={processedStories().length > 0}>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                  <For each={processedStories()}>
                    {(story) => (
                      <WorkBlockCard
                        story={story}
                        duration={editedDurations()[story.title] || story.estimatedDuration}
                        isExpanded={expandedBlocks().has(story.title)}
                        onToggleExpand={() => toggleBlock(story.title)}
                        onDurationChange={(val) => handleDurationChange(story.title, val)}
                        onRemoveStory={() => removeStory(story.title)}
                        onUpdateTask={(taskIndex, updates) =>
                          updateTask(story.title, taskIndex, updates)
                        }
                        onRemoveTask={(taskIndex) => removeTask(story.title, taskIndex)}
                        onUpdateStory={(updates) => updateStory(story.title, updates)}
                      />
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </Show>
        </div>
      </div>

      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tempo_extras"
        featureName="AI Brain Dump Processing"
      />
      <QueuePickerModal
        isOpen={showQueuePicker()}
        onClose={() => setShowQueuePicker(false)}
        onSelect={handlePullFromQueue}
      />
      <VoiceInputOverlay
        isOpen={showVoiceOverlay()}
        onClose={(transcript) => {
          handleVoiceResult(transcript);
          setShowVoiceOverlay(false);
        }}
        onCancel={() => setShowVoiceOverlay(false)}
      />

      <ResolveMentionsModal
        isOpen={showMentionResolver()}
        onClose={() => setShowMentionResolver(false)}
        unresolvedMentions={unresolvedMentions()}
        onResolved={async (resolvedMentions) => {
          // Update each task with the resolved mentions
          for (const resolved of resolvedMentions) {
            // Find the task that has this mention and update it
            await QueueService.updateTaskMentionsByOriginalName(
              resolved.originalName,
              resolved.entryId,
              resolved.entryName
            );
          }
          log.info(`Resolved ${resolvedMentions.length} mentions`);
        }}
      />

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        li:hover .task-inline-actions { opacity: 1 !important; }
      `}</style>
    </>
  );
};
