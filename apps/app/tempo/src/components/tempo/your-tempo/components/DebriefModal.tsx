/**
 * DebriefModal Component - S-Tier Design
 *
 * A cinematic reflection experience. The modal feels like opening a journal,
 * not filling out a form. Ratings are expressive, sections breathe.
 *
 * Design Philosophy:
 * - Ratings are emotional, not clinical
 * - Journal sections invite writing
 * - Stats celebrate achievement
 * - Every interaction feels intentional
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  createEffect,
  createMemo,
  For,
  Show,
  onMount,
  onCleanup,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  X,
  Lightbulb,
  Warning,
  Trophy,
  Prohibit,
  Heart,
  ArrowRight,
  NotePencil,
  FloppyDisk,
  Trash,
  Gear,
  CaretDown,
  CaretUp,
  Microphone,
  Timer,
  CheckCircle,
  Target,
  Lightning,
  Heartbeat,
  Smiley,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Button } from '../../ui/button';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { logger } from '@shared/auth';
import { SmartVoiceModal } from './SmartVoiceModal';
import { YourTempoStorageService } from '../services/your-tempo-storage.service';
import { extractFromTexts } from '../utils/extraction';
import { MentionInput, type TriggerType } from '../../shared/components/MentionInput';
import {
  TagMentionAutocomplete,
  type TagMentionEntry,
} from '../../shared/components/TagMentionAutocomplete';
import type {
  SessionDebrief,
  SessionRatings,
  JournalSection,
  JournalSectionType,
  SessionMetricsSnapshot,
} from '../types';
import { JOURNAL_SECTION_CONFIG, DEFAULT_JOURNAL_SECTIONS, DEBRIEF_SCHEMA_VERSION } from '../types';

const log = logger.create('DebriefModal');

// ============================================================================
// TYPES & CONFIG
// ============================================================================

export interface DebriefModalProps {
  sessionDate: string;
  isOpen: boolean;
  onClose: () => void;
  onSave?: (debrief: SessionDebrief) => void;
  sessionMetrics?: SessionMetricsSnapshot;
}

// Icon mapping for section types
const SECTION_ICONS: Record<
  JournalSectionType,
  Component<{ size?: number; color?: string; weight?: string }>
> = {
  learnings: Lightbulb,
  painPoints: Warning,
  wins: Trophy,
  blockers: Prohibit,
  gratitude: Heart,
  nextSteps: ArrowRight,
  freeform: NotePencil,
};

const SECTION_COLORS: Record<JournalSectionType, string> = {
  learnings: '#F59E0B',
  painPoints: tempoDesign.colors.destructive,
  wins: tempoDesign.colors.frog,
  blockers: '#EF4444',
  gratitude: '#EC4899',
  nextSteps: tempoDesign.colors.primary,
  freeform: tempoDesign.colors.mutedForeground,
};

// Rating configuration
const RATING_CONFIG: {
  key: keyof SessionRatings;
  label: string;
  icon: Component<{ size?: number; color?: string; weight?: string }>;
  description: string;
  inverted?: boolean;
}[] = [
  {
    key: 'productivity',
    label: 'Productivity',
    icon: Target,
    description: 'How much did you accomplish?',
  },
  { key: 'focus', label: 'Focus', icon: Target, description: 'How well could you concentrate?' },
  { key: 'energy', label: 'Energy', icon: Lightning, description: 'What was your energy level?' },
  {
    key: 'stress',
    label: 'Stress',
    icon: Heartbeat,
    description: 'How stressed were you?',
    inverted: true,
  },
  {
    key: 'satisfaction',
    label: 'Satisfaction',
    icon: Smiley,
    description: 'How satisfied are you?',
  },
];

// ============================================================================
// RATING SLIDER - Expressive, not clinical
// ============================================================================

interface RatingSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  description: string;
  inverted?: boolean;
  icon: Component<{ size?: number; color?: string; weight?: string }>;
}

const RatingSlider: Component<RatingSliderProps> = (props) => {
  const getColor = () => {
    const value = props.inverted ? 11 - props.value : props.value;
    if (value <= 3) return tempoDesign.colors.destructive;
    if (value <= 5) return tempoDesign.colors.amber[600];
    if (value <= 7) return tempoDesign.colors.amber[200];
    return tempoDesign.colors.frog;
  };

  const progressPercent = () => ((props.value - 1) / 9) * 100;
  const Icon = props.icon;

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '16px',
        padding: '12px 0',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: '36px',
          height: '36px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: `${getColor()}15`,
          'border-radius': '10px',
          'flex-shrink': 0,
          transition: 'all 0.2s ease',
        }}
      >
        <Icon size={18} color={getColor()} weight="duotone" />
      </div>

      {/* Label and Slider */}
      <div style={{ flex: 1 }}>
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'baseline',
            'margin-bottom': '8px',
          }}
        >
          <span
            style={{
              'font-size': '13px',
              'font-weight': '500',
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.label}
          </span>
          <span
            style={{
              'font-size': '20px',
              'font-weight': '700',
              'font-family': tempoDesign.typography.monoFamily,
              color: getColor(),
              'min-width': '32px',
              'text-align': 'right',
            }}
          >
            {props.value}
          </span>
        </div>

        {/* Slider Track */}
        <div style={{ position: 'relative', height: '6px' }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: '6px',
              background: tempoDesign.colors.secondary,
              'border-radius': '3px',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              height: '6px',
              width: `${progressPercent()}%`,
              background: getColor(),
              'border-radius': '3px',
              transition: 'width 0.15s ease, background 0.2s ease',
            }}
          />
          <input
            type="range"
            min="1"
            max="10"
            value={props.value}
            onInput={(e) => props.onChange(parseInt(e.currentTarget.value))}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '-4px',
              height: '14px',
              background: 'transparent',
              appearance: 'none',
              cursor: 'pointer',
              'z-index': 1,
            }}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// JOURNAL SECTION - Inviting, not intimidating
// ============================================================================

interface JournalSectionInputProps {
  type: JournalSectionType;
  value: string;
  onChange: (value: string) => void;
  isExpanded: boolean;
  onToggle: () => void;
  existingTags: TagMentionEntry[];
}

const JournalSectionInput: Component<JournalSectionInputProps> = (props) => {
  const config = createMemo(() => JOURNAL_SECTION_CONFIG[props.type]);
  const IconComponent = SECTION_ICONS[props.type];
  const sectionColor = createMemo(() => SECTION_COLORS[props.type]);

  const hasContent = () => props.value.trim().length > 0;
  const wordCount = () => {
    const words = props.value.trim().split(/\s+/).filter(Boolean);
    return words.length;
  };

  // Tag autocomplete
  const [showTagAutocomplete, setShowTagAutocomplete] = createSignal(false);
  const [tagQuery, setTagQuery] = createSignal('');
  let inputContainerRef: HTMLDivElement | undefined;

  const handleMentionTrigger = (query: string, triggerType: TriggerType) => {
    if (triggerType === 'tag') {
      setTagQuery(query);
      setShowTagAutocomplete(true);
    } else {
      setShowTagAutocomplete(false);
    }
  };

  const handleMentionClose = () => {
    setShowTagAutocomplete(false);
    setTagQuery('');
  };

  const handleTagSelect = (tag: TagMentionEntry) => {
    const currentValue = props.value;
    const lastHashIndex = currentValue.lastIndexOf('#');
    if (lastHashIndex >= 0) {
      const beforeHash = currentValue.substring(0, lastHashIndex);
      const afterQuery = currentValue.substring(lastHashIndex + 1 + tagQuery().length);
      props.onChange(`${beforeHash}#${tag.tagName}${afterQuery}`);
    }
    handleMentionClose();
  };

  return (
    <div
      style={{
        'margin-bottom': '8px',
        'border-radius': '12px',
        overflow: 'hidden',
        background: props.isExpanded ? tempoDesign.colors.card : 'transparent',
        border: `1px solid ${props.isExpanded ? `${sectionColor()}30` : tempoDesign.colors.border}`,
        transition: 'all 0.2s ease',
      }}
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => props.onToggle()}
        style={{
          width: '100%',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '14px 16px',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          'text-align': 'left',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: `${sectionColor()}15`,
              'border-radius': '8px',
            }}
          >
            <IconComponent size={16} color={sectionColor()} weight="duotone" />
          </div>
          <span
            style={{
              'font-size': '14px',
              'font-weight': '500',
              color: tempoDesign.colors.foreground,
            }}
          >
            {config().label}
          </span>
          <Show when={hasContent()}>
            <span
              style={{
                'font-size': '11px',
                'font-weight': '500',
                color: sectionColor(),
                background: `${sectionColor()}15`,
                padding: '2px 8px',
                'border-radius': '10px',
              }}
            >
              {wordCount()} words
            </span>
          </Show>
        </div>
        <div
          style={{
            width: '24px',
            height: '24px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'border-radius': '6px',
            background: props.isExpanded ? `${sectionColor()}15` : tempoDesign.colors.secondary,
          }}
        >
          <Show when={props.isExpanded} fallback={<CaretDown size={14} />}>
            <CaretUp size={14} color={sectionColor()} />
          </Show>
        </div>
      </button>

      {/* Content */}
      <Show when={props.isExpanded}>
        <div style={{ padding: '0 16px 16px' }}>
          <div ref={inputContainerRef} style={{ position: 'relative' }}>
            <MentionInput
              value={props.value}
              onChange={props.onChange}
              onMentionTrigger={handleMentionTrigger}
              onMentionClose={handleMentionClose}
              placeholder={config().placeholder}
              minHeight="120px"
              enableTagMentions={true}
            />
            <Show when={showTagAutocomplete()}>
              <TagMentionAutocomplete
                query={tagQuery()}
                tags={props.existingTags}
                onSelect={handleTagSelect}
                onClose={handleMentionClose}
                usePortal={true}
                anchorRef={() => inputContainerRef}
              />
            </Show>
          </div>
          <p
            style={{
              'font-size': '11px',
              color: tempoDesign.colors.mutedForeground,
              'margin-top': '8px',
              margin: 0,
              'padding-top': '8px',
            }}
          >
            {config().description}
          </p>
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// SESSION STATS - Celebrate achievement
// ============================================================================

interface StatsCardProps {
  icon: Component<{ size?: number; color?: string; weight?: string }>;
  value: number | string;
  label: string;
  color: string;
  total?: number;
}

const StatsCard: Component<StatsCardProps> = (props) => {
  const Icon = props.icon;
  const hasTotal = () => props.total !== undefined;
  const percentage = () => {
    if (!hasTotal() || props.total === 0) return 0;
    return Math.round(((props.value as number) / props.total!) * 100);
  };

  return (
    <div
      style={{
        padding: '16px',
        background: tempoDesign.colors.card,
        'border-radius': '12px',
        border: `1px solid ${tempoDesign.colors.border}`,
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        gap: '8px',
      }}
    >
      <Icon size={20} color={props.color} weight="duotone" />
      <div style={{ 'text-align': 'center' }}>
        <div
          style={{
            'font-size': '24px',
            'font-weight': '700',
            'font-family': tempoDesign.typography.monoFamily,
            color: props.color,
            'line-height': '1',
          }}
        >
          {props.value}
          <Show when={hasTotal()}>
            <span
              style={{
                'font-size': '14px',
                'font-weight': '400',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              /{props.total}
            </span>
          </Show>
        </div>
        <div
          style={{
            'font-size': '11px',
            color: tempoDesign.colors.mutedForeground,
            'margin-top': '4px',
          }}
        >
          {props.label}
        </div>
      </div>
      <Show when={hasTotal()}>
        <div
          style={{
            width: '100%',
            height: '4px',
            background: tempoDesign.colors.secondary,
            'border-radius': '2px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${percentage()}%`,
              background: props.color,
              'border-radius': '2px',
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const DebriefModal: Component<DebriefModalProps> = (props) => {
  const [ratings, setRatings] = createSignal<SessionRatings>({
    productivity: 5,
    focus: 5,
    energy: 5,
    stress: 5,
    satisfaction: 5,
  });

  const [journalContent, setJournalContent] = createSignal<Record<JournalSectionType, string>>({
    learnings: '',
    painPoints: '',
    wins: '',
    blockers: '',
    gratitude: '',
    nextSteps: '',
    freeform: '',
  });

  const [enabledSections, setEnabledSections] =
    createSignal<JournalSectionType[]>(DEFAULT_JOURNAL_SECTIONS);
  const [expandedSections, setExpandedSections] = createSignal<Set<JournalSectionType>>(
    new Set(['learnings', 'wins'])
  );
  const [showSettings, setShowSettings] = createSignal(false);
  const [isSaving, setIsSaving] = createSignal(false);
  const [existingDebrief, setExistingDebrief] = createSignal<SessionDebrief | null>(null);
  const [showSmartVoice, setShowSmartVoice] = createSignal(false);

  // Existing tags for autocomplete
  const existingTags = createMemo(() => {
    const allDebriefs = YourTempoStorageService.getAllDebriefs();
    const tagCounts = new Map<string, number>();
    for (const debrief of allDebriefs) {
      if (debrief.extracted?.tags) {
        for (const tag of debrief.extracted.tags) {
          const count = tagCounts.get(tag.name) || 0;
          tagCounts.set(tag.name, count + tag.count);
        }
      }
    }
    return Array.from(tagCounts.entries())
      .map(
        ([tagName, count]): TagMentionEntry => ({
          tagName,
          entryCount: count,
          isPinned: false,
          type: 'tag',
        })
      )
      .sort((a, b) => b.entryCount - a.entryCount);
  });

  // Load existing debrief
  onMount(() => {
    const existing = YourTempoStorageService.getDebrief(props.sessionDate);
    if (existing) {
      setExistingDebrief(existing);
      setRatings(existing.ratings);
      setEnabledSections(existing.enabledSections);

      const content: Record<JournalSectionType, string> = {
        learnings: '',
        painPoints: '',
        wins: '',
        blockers: '',
        gratitude: '',
        nextSteps: '',
        freeform: '',
      };
      for (const section of existing.journal) {
        content[section.type] = section.content;
      }
      setJournalContent(content);

      const expanded = new Set<JournalSectionType>();
      for (const section of existing.journal) {
        if (section.content) expanded.add(section.type);
      }
      if (expanded.size === 0) {
        expanded.add('learnings');
        expanded.add('wins');
      }
      setExpandedSections(expanded);
      log.debug('Loaded existing debrief', { sessionDate: props.sessionDate });
    }
  });

  // Escape key handler
  createEffect(() => {
    if (!props.isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
  });

  const toggleSection = (type: JournalSectionType) => {
    const expanded = new Set(expandedSections());
    if (expanded.has(type)) {
      expanded.delete(type);
    } else {
      expanded.add(type);
    }
    setExpandedSections(expanded);
  };

  const toggleSectionEnabled = (type: JournalSectionType) => {
    const enabled = [...enabledSections()];
    const index = enabled.indexOf(type);
    if (index >= 0) {
      enabled.splice(index, 1);
    } else {
      enabled.push(type);
    }
    setEnabledSections(enabled);
  };

  const updateRating = (key: keyof SessionRatings, value: number) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
  };

  const updateJournalContent = (type: JournalSectionType, value: string) => {
    setJournalContent((prev) => ({ ...prev, [type]: value }));
  };

  const handleVoiceTranscript = (section: JournalSectionType, text: string) => {
    if (!enabledSections().includes(section)) {
      setEnabledSections((prev) => [...prev, section]);
    }
    const currentContent = journalContent()[section];
    const separator = currentContent.trim() ? '\n\n' : '';
    updateJournalContent(section, currentContent + separator + text);
    setExpandedSections((prev) => new Set([...prev, section]));
    log.info('Voice transcript added', { section, length: text.length });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const content = journalContent();
      const now = new Date().toISOString();

      const journal: JournalSection[] = enabledSections()
        .filter((type) => content[type].trim().length > 0)
        .map((type) => ({
          type,
          content: content[type],
          lastUpdated: now,
        }));

      const textsToExtract = Object.values(content).filter((t) => t.trim().length > 0);
      const extracted = extractFromTexts(textsToExtract);

      const debrief: Partial<SessionDebrief> & { sessionDate: string } = {
        id: existingDebrief()?.id,
        sessionDate: props.sessionDate,
        ratings: ratings(),
        sessionMetrics: props.sessionMetrics,
        journal,
        enabledSections: enabledSections(),
        extracted: {
          tags: extracted.tags,
          mentions: extracted.mentions,
        },
        schemaVersion: DEBRIEF_SCHEMA_VERSION,
      };

      const saved = YourTempoStorageService.saveDebrief(debrief);
      log.info('Saved debrief', {
        sessionDate: props.sessionDate,
        sectionsWithContent: journal.length,
        tagsExtracted: extracted.tags.length,
      });
      props.onSave?.(saved);
      props.onClose();
    } catch (error) {
      log.error('Failed to save debrief:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    if (!existingDebrief()) return;
    // eslint-disable-next-line no-alert
    if (confirm('Delete this debrief? This cannot be undone.')) {
      YourTempoStorageService.deleteDebrief(props.sessionDate);
      log.info('Deleted debrief', { sessionDate: props.sessionDate });
      props.onClose();
    }
  };

  // Format date nicely
  const formattedDate = () => {
    const [year, month, day] = props.sessionDate.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  };

  return (
    <Show when={props.isOpen}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            'backdrop-filter': 'blur(4px)',
            'z-index': 1000,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
        >
          {/* Modal */}
          <div
            style={{
              background: tempoDesign.colors.background,
              'border-radius': '20px',
              border: `1px solid ${tempoDesign.colors.border}`,
              'box-shadow': '0 25px 80px rgba(0, 0, 0, 0.5)',
              width: '100%',
              'max-width': '580px',
              'max-height': '85vh',
              overflow: 'hidden',
              display: 'flex',
              'flex-direction': 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '24px 28px',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
              }}
            >
              <div>
                <h2
                  style={{
                    'font-size': '20px',
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                  }}
                >
                  {existingDebrief() ? 'Edit Debrief' : 'Session Debrief'}
                </h2>
                <p
                  style={{
                    'font-size': '13px',
                    color: tempoDesign.colors.mutedForeground,
                    margin: '4px 0 0 0',
                  }}
                >
                  {formattedDate()}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowSmartVoice(true)}
                  title="Voice Debrief"
                  style={{
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'border-radius': '10px',
                    border: 'none',
                    background: `${tempoDesign.colors.primary}15`,
                    color: tempoDesign.colors.primary,
                    cursor: 'pointer',
                  }}
                >
                  <Microphone size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(!showSettings())}
                  title="Settings"
                  style={{
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'border-radius': '10px',
                    border: 'none',
                    background: showSettings()
                      ? tempoDesign.colors.secondary
                      : tempoDesign.colors.card,
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                  }}
                >
                  <Gear size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => props.onClose()}
                  title="Close"
                  style={{
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'border-radius': '10px',
                    border: 'none',
                    background: tempoDesign.colors.card,
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Content */}
            <div
              style={{
                flex: 1,
                'overflow-y': 'auto',
                padding: '24px 28px',
              }}
            >
              {/* Settings Panel */}
              <Show when={showSettings()}>
                <div
                  style={{
                    'margin-bottom': '24px',
                    padding: '16px',
                    background: tempoDesign.colors.secondary,
                    'border-radius': '12px',
                  }}
                >
                  <h3
                    style={{
                      'font-size': '12px',
                      'font-weight': '600',
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.05em',
                      color: tempoDesign.colors.mutedForeground,
                      'margin-bottom': '12px',
                    }}
                  >
                    Journal Sections
                  </h3>
                  <Grid columns={2} gap="sm">
                    <For each={Object.keys(JOURNAL_SECTION_CONFIG) as JournalSectionType[]}>
                      {(type) => {
                        const config = JOURNAL_SECTION_CONFIG[type];
                        const isEnabled = () => enabledSections().includes(type);
                        const IconComp = SECTION_ICONS[type];
                        const color = SECTION_COLORS[type];
                        return (
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '8px',
                              padding: '8px 12px',
                              'border-radius': '8px',
                              background: isEnabled() ? `${color}10` : 'transparent',
                              border: `1px solid ${isEnabled() ? `${color}30` : 'transparent'}`,
                              cursor: 'pointer',
                            }}
                            onClick={() => toggleSectionEnabled(type)}
                          >
                            <NeoCheckbox
                              checked={isEnabled()}
                              onChange={() => toggleSectionEnabled(type)}
                            />
                            <IconComp
                              size={14}
                              color={isEnabled() ? color : tempoDesign.colors.mutedForeground}
                            />
                            <span
                              style={{
                                'font-size': '12px',
                                color: isEnabled()
                                  ? tempoDesign.colors.foreground
                                  : tempoDesign.colors.mutedForeground,
                              }}
                            >
                              {config.label.replace('?', '')}
                            </span>
                          </div>
                        );
                      }}
                    </For>
                  </Grid>
                </div>
              </Show>

              {/* Session Stats */}
              <Show when={props.sessionMetrics}>
                <div style={{ 'margin-bottom': '28px' }}>
                  <h3
                    style={{
                      'font-size': '12px',
                      'font-weight': '600',
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.05em',
                      color: tempoDesign.colors.mutedForeground,
                      'margin-bottom': '12px',
                    }}
                  >
                    Session Stats
                  </h3>
                  <Grid columns={3} gap="md">
                    <StatsCard
                      icon={Timer}
                      value={`${Math.round((props.sessionMetrics!.totalFocusTime || 0) / 60)}m`}
                      label="Focus Time"
                      color={tempoDesign.colors.primary}
                    />
                    <StatsCard
                      icon={CheckCircle}
                      value={props.sessionMetrics!.completedTasks}
                      total={props.sessionMetrics!.totalTasks}
                      label="Tasks"
                      color={tempoDesign.colors.frog}
                    />
                    <StatsCard
                      icon={Target}
                      value={props.sessionMetrics!.completedStoryBlocks}
                      total={props.sessionMetrics!.totalStoryBlocks}
                      label="Blocks"
                      color={tempoDesign.colors.amber[600]}
                    />
                  </Grid>
                </div>
              </Show>

              {/* Ratings */}
              <div style={{ 'margin-bottom': '28px' }}>
                <h3
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: tempoDesign.colors.mutedForeground,
                    'margin-bottom': '8px',
                  }}
                >
                  How did it go?
                </h3>
                <div
                  style={{
                    background: tempoDesign.colors.card,
                    'border-radius': '12px',
                    border: `1px solid ${tempoDesign.colors.border}`,
                    padding: '8px 16px',
                  }}
                >
                  <For each={RATING_CONFIG}>
                    {(config) => (
                      <RatingSlider
                        label={config.label}
                        value={ratings()[config.key]}
                        onChange={(v) => updateRating(config.key, v)}
                        description={config.description}
                        inverted={config.inverted}
                        icon={config.icon}
                      />
                    )}
                  </For>
                </div>
              </div>

              {/* Journal Sections */}
              <div>
                <h3
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: tempoDesign.colors.mutedForeground,
                    'margin-bottom': '12px',
                  }}
                >
                  Reflect
                </h3>
                <For each={enabledSections()}>
                  {(type) => (
                    <JournalSectionInput
                      type={type}
                      value={journalContent()[type]}
                      onChange={(v) => updateJournalContent(type, v)}
                      isExpanded={expandedSections().has(type)}
                      onToggle={() => toggleSection(type)}
                      existingTags={existingTags()}
                    />
                  )}
                </For>
              </div>
            </div>

            {/* Footer */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '16px 28px',
                'border-top': `1px solid ${tempoDesign.colors.border}`,
                background: tempoDesign.colors.card,
              }}
            >
              <Show when={existingDebrief()} fallback={<div />}>
                <button
                  type="button"
                  onClick={handleDelete}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    'border-radius': '8px',
                    border: 'none',
                    background: 'transparent',
                    color: tempoDesign.colors.destructive,
                    'font-size': '13px',
                    cursor: 'pointer',
                  }}
                >
                  <Trash size={14} />
                  Delete
                </button>
              </Show>

              <div style={{ display: 'flex', gap: '12px' }}>
                <Button variant="outline" onClick={() => props.onClose()}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={isSaving()}>
                  <FloppyDisk size={16} style={{ 'margin-right': '6px' }} />
                  {isSaving() ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Portal>

      {/* Smart Voice Modal */}
      <SmartVoiceModal
        isOpen={showSmartVoice()}
        onClose={() => setShowSmartVoice(false)}
        onAddTranscript={handleVoiceTranscript}
        sessionContext={
          props.sessionMetrics
            ? {
                completedTasks: props.sessionMetrics.completedTasks,
                totalTasks: props.sessionMetrics.totalTasks,
                focusMinutes: Math.round((props.sessionMetrics.totalFocusTime || 0) / 60),
              }
            : undefined
        }
      />
    </Show>
  );
};

export default DebriefModal;
