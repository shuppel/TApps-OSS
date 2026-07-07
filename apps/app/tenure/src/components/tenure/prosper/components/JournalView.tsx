/**
 * Career Journal - Quarterly Check-ins & Accomplishment Tracking
 *
 * Features:
 * - Quarterly check-in wizard with consistent prompts
 * - Mood tracking (thriving → burnt-out scale)
 * - Accomplishment capture (projects, metrics, recognition)
 * - Historical timeline view
 * - Quick accomplishment log between check-ins
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, For, Show, JSX } from 'solid-js';
import { prosperStore } from '../store';
import {
  QuarterlyCheckIn,
  MoodLevel,
  AccomplishmentEntry,
  AccomplishmentType,
  getCurrentQuarter,
  getQuarterDates,
} from '../../../../schemas/tenure';
import { NotePencil } from 'phosphor-solid';
import { MobileLayout } from '../../lib/MobileLayout';
import { PageHeader } from '../../lib/PageHeader';
import { MobileDrawerNavItem } from '../../lib/mobile-menu-context';
import { Grid } from '@shared/ui'

// ============================================================================
// TYPES
// ============================================================================

interface JournalViewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  currentTheme: () => any;
  onNavigate: (section: 'dashboard' | 'your-worth' | 'journal' | 'reviews' | 'export') => void;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
}

// ==========================================================================
// ICON COMPONENTS FOR NAV
// ==========================================================================

const IconHome: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const IconDollar: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);

const IconJournal: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <line x1="8" y1="7" x2="16" y2="7" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

const IconReview: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconExport: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

// ==========================================================================
// NAVIGATION CONSTANTS
// ==========================================================================

const PROSPER_NAV_ITEMS: MobileDrawerNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: IconHome, ariaLabel: 'Dashboard' },
  {
    id: 'your-worth',
    label: 'Your Worth',
    icon: IconDollar,
    ariaLabel: 'Your Worth - Compensation tracking',
  },
  { id: 'journal', label: 'Journal', icon: IconJournal, ariaLabel: 'Journal - Career log' },
  { id: 'reviews', label: '360 Reviews', icon: IconReview, ariaLabel: '360 Reviews' },
  { id: 'export', label: 'Export', icon: IconExport, ariaLabel: 'Export data' },
];

// ============================================================================
// LOCAL MOOD COLOR HELPER
// ============================================================================

const getMoodColor = (mood: MoodLevel | undefined): string => {
  switch (mood) {
    case 'thriving':
      return '#10B981'; // green
    case 'satisfied':
      return '#3B82F6'; // blue
    case 'neutral':
      return '#6B7280'; // gray
    case 'struggling':
      return '#F59E0B'; // orange
    case 'burnt-out':
      return '#EF4444'; // red
    default:
      return '#6B7280';
  }
};

// ============================================================================
// ICONS
// ============================================================================

const PlusIcon: Component = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const CheckIcon: Component = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

// ============================================================================
// QUARTERLY CHECK-IN WIZARD
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CheckInWizard: Component<{ onClose: () => void; theme: () => any }> = (props) => {
  const theme = () => props.theme();
  const [step, setStep] = createSignal(1);
  const totalSteps = 5;

  const currentQuarter = getCurrentQuarter();
  const quarterDates = getQuarterDates(currentQuarter.year, currentQuarter.quarterNumber);

  // Form state
  const [company, setCompany] = createSignal('');
  const [title, setTitle] = createSignal('');
  const [satisfactionScore, setSatisfactionScore] = createSignal(7);
  const [mood, setMood] = createSignal<MoodLevel>('satisfied');
  const [accomplishments, setAccomplishments] = createSignal('');
  const [challenges, setChallenges] = createSignal('');
  const [learningGoals, setLearningGoals] = createSignal('');
  const [privateNotes, setPrivateNotes] = createSignal('');

  const handleSubmit = () => {
    const checkIn: Omit<QuarterlyCheckIn, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
      quarter: currentQuarter.quarter,
      year: currentQuarter.year,
      quarterNumber: currentQuarter.quarterNumber,
      periodStart: quarterDates.start,
      periodEnd: quarterDates.end,
      employerId: prosperStore.state.employmentState.currentEmployerId,
      company: company() || prosperStore.state.employmentState.currentCompany || 'N/A',
      title: title() || prosperStore.state.employmentState.currentTitle || 'N/A',
      accomplishments: {
        projectIds: [],
        metricIds: [],
        customAccomplishments: accomplishments()
          ? accomplishments().split('\n').filter(Boolean)
          : [],
      },
      reflection: {
        satisfactionScore: satisfactionScore(),
        mood: mood(),
        whatIsGoingWell: accomplishments(),
        challenges: challenges(),
        learningGoals: learningGoals(),
        privateNotes: privateNotes(),
      },
      skillsGained: [],
      certificationsEarned: [],
      trainingsCompleted: [],
      isDraft: false,
      completedAt: new Date(),
    };

    prosperStore.addCheckIn(checkIn);
    props.onClose();
  };

  // Style helpers
  const inputStyle = () => ({
    width: '100%',
    padding: '10px 12px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '8px',
    color: theme().colors.text,
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  const primaryButtonStyle = () => ({
    background: theme().colors.secondary,
    color: '#FFF',
    border: 'none',
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-weight': '600',
    'font-size': '14px',
  });

  const secondaryButtonStyle = () => ({
    background: 'transparent',
    color: theme().colors.textMuted,
    border: `1px solid ${theme().colors.border}`,
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  const FormField: Component<{ label: string; required?: boolean; children: JSX.Element }> = (
    fieldProps
  ) => (
    <div>
      <label
        style={{
          display: 'block',
          'font-size': '14px',
          'font-weight': '500',
          color: theme().colors.text,
          'margin-bottom': '6px',
        }}
      >
        {fieldProps.label}
        <Show when={fieldProps.required}>
          <span style={{ color: theme().colors.accent }}>*</span>
        </Show>
      </label>
      {fieldProps.children}
    </div>
  );

  const WizardNavigation: Component<{
    onNext: () => void;
    onBack?: () => void;
    onCancel: () => void;
  }> = (navProps) => (
    <div
      style={{
        'margin-top': '24px',
        display: 'flex',
        gap: '12px',
        'justify-content': 'space-between',
      }}
    >
      <button type="button" onClick={() => navProps.onCancel()} style={secondaryButtonStyle()}>
        Cancel
      </button>
      <div style={{ display: 'flex', gap: '12px' }}>
        <Show when={navProps.onBack}>
          <button type="button" onClick={() => navProps.onBack?.()} style={secondaryButtonStyle()}>
            Back
          </button>
        </Show>
        <button type="button" onClick={() => navProps.onNext()} style={primaryButtonStyle()}>
          Next
        </button>
      </div>
    </div>
  );

  return (
    <div
      style={{
        background: theme().colors.surface,
        padding: '32px',
        'border-radius': '16px',
        border: `1px solid ${theme().colors.border}`,
        'max-width': '700px',
        margin: '0 auto',
      }}
    >
      {/* Progress Bar */}
      <div style={{ 'margin-bottom': '32px' }}>
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
            'margin-bottom': '8px',
          }}
        >
          <h2
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '24px',
              color: theme().colors.text,
              margin: 0,
            }}
          >
            {currentQuarter.quarter} Check-In
          </h2>
          <span style={{ 'font-size': '14px', color: theme().colors.textMuted }}>
            Step {step()} of {totalSteps}
          </span>
        </div>
        <div
          style={{
            width: '100%',
            height: '4px',
            background: theme().colors.background,
            'border-radius': '2px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${(step() / totalSteps) * 100}%`,
              height: '100%',
              background: theme().colors.secondary,
              transition: 'width 0.3s',
            }}
          />
        </div>
      </div>

      {/* Step 1: Employment Context */}
      <Show when={step() === 1}>
        <div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              'margin-bottom': '16px',
            }}
          >
            Current Employment
          </h3>
          <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
            Tell us about your current role this quarter
          </p>

          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
            <FormField label="Company">
              <input
                type="text"
                value={company()}
                onInput={(e) => setCompany(e.currentTarget.value)}
                placeholder={
                  prosperStore.state.employmentState.currentCompany || 'Enter company name'
                }
                style={inputStyle()}
              />
            </FormField>

            <FormField label="Job Title">
              <input
                type="text"
                value={title()}
                onInput={(e) => setTitle(e.currentTarget.value)}
                placeholder={
                  prosperStore.state.employmentState.currentTitle || 'Enter your job title'
                }
                style={inputStyle()}
              />
            </FormField>
          </div>

          <WizardNavigation onNext={() => setStep(2)} onCancel={props.onClose} />
        </div>
      </Show>

      {/* Step 2: Satisfaction & Mood */}
      <Show when={step() === 2}>
        <div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              'margin-bottom': '16px',
            }}
          >
            How are you feeling?
          </h3>
          <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
            Rate your satisfaction and overall mood this quarter
          </p>

          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '24px' }}>
            {/* Satisfaction Score */}
            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': '14px',
                  'font-weight': '500',
                  color: theme().colors.text,
                  'margin-bottom': '12px',
                }}
              >
                Satisfaction Score:{' '}
                <span
                  style={{
                    color: theme().colors.primary,
                    'font-size': '20px',
                    'font-weight': 'bold',
                  }}
                >
                  {satisfactionScore()}
                </span>
                /10
              </label>
              <input
                type="range"
                min="1"
                max="10"
                value={satisfactionScore()}
                onInput={(e) => setSatisfactionScore(parseInt(e.currentTarget.value))}
                style={{
                  width: '100%',
                  height: '6px',
                  'border-radius': '3px',
                  background: `linear-gradient(to right, ${theme().colors.accent} 0%, ${theme().colors.secondary} 50%, ${theme().colors.primary} 100%)`,
                  appearance: 'none',
                }}
              />
              <div
                style={{ display: 'flex', 'justify-content': 'space-between', 'margin-top': '8px' }}
              >
                <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                  Not Satisfied
                </span>
                <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                  Very Satisfied
                </span>
              </div>
            </div>

            {/* Mood Selection */}
            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': '14px',
                  'font-weight': '500',
                  color: theme().colors.text,
                  'margin-bottom': '12px',
                }}
              >
                Overall Mood
              </label>
              <Grid columns={5} gap="sm">
                <For
                  each={
                    ['thriving', 'satisfied', 'neutral', 'struggling', 'burnt-out'] as MoodLevel[]
                  }
                >
                  {(moodOption) => {
                    const isSelected = () => mood() === moodOption;
                    return (
                      <button
                        type="button"
                        onClick={() => setMood(moodOption)}
                        style={{
                          padding: '12px 8px',
                          'border-radius': '8px',
                          border: `2px solid ${isSelected() ? getMoodColor(moodOption) : theme().colors.border}`,
                          background: isSelected()
                            ? getMoodColor(moodOption)
                            : theme().colors.background,
                          color: isSelected() ? '#FFF' : theme().colors.text,
                          cursor: 'pointer',
                          'font-size': '12px',
                          'text-transform': 'capitalize',
                          transition: 'all 0.2s',
                        }}
                      >
                        {moodOption.replace('-', ' ')}
                      </button>
                    );
                  }}
                </For>
              </Grid>
            </div>
          </div>

          <WizardNavigation
            onNext={() => setStep(3)}
            onBack={() => setStep(1)}
            onCancel={props.onClose}
          />
        </div>
      </Show>

      {/* Step 3: Accomplishments */}
      <Show when={step() === 3}>
        <div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              'margin-bottom': '16px',
            }}
          >
            What went well?
          </h3>
          <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
            List your key accomplishments this quarter (one per line)
          </p>

          <FormField label="Accomplishments">
            <textarea
              value={accomplishments()}
              onInput={(e) => setAccomplishments(e.currentTarget.value)}
              placeholder={`Example:\n- Led the migration to new infrastructure\n- Shipped feature X ahead of schedule\n- Received recognition from CEO`}
              rows={8}
              style={{ ...inputStyle(), resize: 'vertical' }}
            />
          </FormField>

          <WizardNavigation
            onNext={() => setStep(4)}
            onBack={() => setStep(2)}
            onCancel={props.onClose}
          />
        </div>
      </Show>

      {/* Step 4: Challenges & Growth */}
      <Show when={step() === 4}>
        <div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              'margin-bottom': '16px',
            }}
          >
            Challenges & Learning
          </h3>
          <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
            Reflect on difficulties and areas for growth
          </p>

          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
            <FormField label="What challenges did you face?">
              <textarea
                value={challenges()}
                onInput={(e) => setChallenges(e.currentTarget.value)}
                placeholder="Describe obstacles, setbacks, or difficulties..."
                rows={4}
                style={{ ...inputStyle(), resize: 'vertical' }}
              />
            </FormField>

            <FormField label="What are your learning goals for next quarter?">
              <textarea
                value={learningGoals()}
                onInput={(e) => setLearningGoals(e.currentTarget.value)}
                placeholder="Skills to develop, knowledge to gain, areas to improve..."
                rows={4}
                style={{ ...inputStyle(), resize: 'vertical' }}
              />
            </FormField>
          </div>

          <WizardNavigation
            onNext={() => setStep(5)}
            onBack={() => setStep(3)}
            onCancel={props.onClose}
          />
        </div>
      </Show>

      {/* Step 5: Private Notes */}
      <Show when={step() === 5}>
        <div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              'margin-bottom': '16px',
            }}
          >
            Private Notes
          </h3>
          <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
            Anything else you want to remember? (This is never exported)
          </p>

          <FormField label="Private Notes (optional)">
            <textarea
              value={privateNotes()}
              onInput={(e) => setPrivateNotes(e.currentTarget.value)}
              placeholder="Personal reflections, sensitive information, or anything you want to keep private..."
              rows={6}
              style={{ ...inputStyle(), resize: 'vertical' }}
            />
          </FormField>

          <div
            style={{
              'margin-top': '24px',
              display: 'flex',
              gap: '12px',
              'justify-content': 'flex-end',
            }}
          >
            <button type="button" onClick={() => setStep(4)} style={secondaryButtonStyle()}>
              Back
            </button>
            <button type="button" onClick={handleSubmit} style={primaryButtonStyle()}>
              Complete Check-In
            </button>
          </div>
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// QUICK ACCOMPLISHMENT LOG
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const QuickAccomplishmentForm: Component<{ onClose: () => void; theme: () => any }> = (props) => {
  const theme = () => props.theme();
  const [title, setTitle] = createSignal('');
  const [description, setDescription] = createSignal('');
  const [type, setType] = createSignal<AccomplishmentType>('milestone');
  const [tags, setTags] = createSignal('');

  const inputStyle = () => ({
    width: '100%',
    padding: '10px 12px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '8px',
    color: theme().colors.text,
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  const primaryButtonStyle = () => ({
    background: theme().colors.secondary,
    color: '#FFF',
    border: 'none',
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-weight': '600',
    'font-size': '14px',
  });

  const secondaryButtonStyle = () => ({
    background: 'transparent',
    color: theme().colors.textMuted,
    border: `1px solid ${theme().colors.border}`,
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  const FormField: Component<{ label: string; required?: boolean; children: JSX.Element }> = (
    fieldProps
  ) => (
    <div>
      <label
        style={{
          display: 'block',
          'font-size': '14px',
          'font-weight': '500',
          color: theme().colors.text,
          'margin-bottom': '6px',
        }}
      >
        {fieldProps.label}
        <Show when={fieldProps.required}>
          <span style={{ color: theme().colors.accent }}>*</span>
        </Show>
      </label>
      {fieldProps.children}
    </div>
  );

  const handleSubmit = (e: globalThis.Event) => {
    e.preventDefault();

    const accomplishment: Omit<AccomplishmentEntry, 'id' | 'userId' | 'createdAt' | 'quarter'> = {
      title: title(),
      description: description() || undefined,
      type: type(),
      date: new Date(),
      employerId: prosperStore.state.employmentState.currentEmployerId,
      tags: tags()
        ? tags()
            .split(',')
            .map((t) => t.trim())
        : [],
      canShowPublicly: true,
      addedToResume: false,
    };

    prosperStore.addAccomplishment(accomplishment);
    props.onClose();
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}
    >
      <FormField label="Title" required>
        <input
          type="text"
          value={title()}
          onInput={(e) => setTitle(e.currentTarget.value)}
          placeholder="Brief description of accomplishment"
          required
          style={inputStyle()}
        />
      </FormField>

      <FormField label="Type">
        <select
          value={type()}
          onChange={(e) => setType(e.currentTarget.value as AccomplishmentType)}
          style={inputStyle()}
        >
          <option value="project">Project</option>
          <option value="metric">Metric/KPI</option>
          <option value="recognition">Recognition</option>
          <option value="learning">Learning</option>
          <option value="milestone">Milestone</option>
          <option value="other">Other</option>
        </select>
      </FormField>

      <FormField label="Description">
        <textarea
          value={description()}
          onInput={(e) => setDescription(e.currentTarget.value)}
          placeholder="Additional details..."
          rows={3}
          style={{ ...inputStyle(), resize: 'vertical' }}
        />
      </FormField>

      <FormField label="Tags (comma-separated)">
        <input
          type="text"
          value={tags()}
          onInput={(e) => setTags(e.currentTarget.value)}
          placeholder="e.g., frontend, leadership, optimization"
          style={inputStyle()}
        />
      </FormField>

      <div style={{ display: 'flex', gap: '12px', 'justify-content': 'flex-end' }}>
        <button type="button" onClick={() => props.onClose()} style={secondaryButtonStyle()}>
          Cancel
        </button>
        <button type="submit" style={primaryButtonStyle()}>
          Add Accomplishment
        </button>
      </div>
    </form>
  );
};

// ============================================================================
// HISTORICAL TIMELINE
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CheckInTimeline: Component<{ theme: () => any }> = (props) => {
  const theme = () => props.theme();
  const checkIns = createMemo(() =>
    [...prosperStore.state.checkIns].sort(
      (a, b) => b.year - a.year || b.quarterNumber - a.quarterNumber
    )
  );

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
      <Show when={checkIns().length === 0}>
        <div
          style={{
            background: theme().colors.surface,
            padding: '48px 32px',
            'border-radius': '16px',
            'text-align': 'center',
            border: `2px dashed ${theme().colors.border}`,
          }}
        >
          <div style={{ display: 'flex', 'justify-content': 'center', 'margin-bottom': '16px' }}>
            <NotePencil width={48} height={48} color={theme().colors.textMuted} />
          </div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              'margin-bottom': '8px',
            }}
          >
            No Check-Ins Yet
          </h3>
          <p style={{ color: theme().colors.textMuted }}>
            Complete your first quarterly check-in to start tracking your journey
          </p>
        </div>
      </Show>

      <For each={checkIns()}>
        {(checkIn) => (
          <div
            style={{
              background: theme().colors.surface,
              padding: '20px',
              'border-radius': '12px',
              border: `1px solid ${theme().colors.border}`,
              'border-left': `4px solid ${
                checkIn.reflection ? getMoodColor(checkIn.reflection.mood) : theme().colors.border
              }`,
            }}
          >
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': 'start',
                'margin-bottom': '12px',
              }}
            >
              <div>
                <h4
                  style={{
                    'font-family': "'Playfair Display', Georgia, serif",
                    'font-size': '18px',
                    color: theme().colors.text,
                    margin: 0,
                  }}
                >
                  {checkIn.quarter}
                </h4>
                <p
                  style={{
                    'font-size': '14px',
                    color: theme().colors.textMuted,
                    margin: '4px 0 0 0',
                  }}
                >
                  {checkIn.company} • {checkIn.title}
                </p>
              </div>
              <div
                style={{
                  padding: '4px 12px',
                  'border-radius': '8px',
                  background: getMoodColor(checkIn.reflection?.mood) + '20',
                  color: getMoodColor(checkIn.reflection?.mood),
                  'font-size': '12px',
                  'font-weight': '600',
                  'text-transform': 'capitalize',
                }}
              >
                {checkIn.reflection?.mood?.replace('-', ' ') || 'Not recorded'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '24px', 'margin-bottom': '12px' }}>
              <div>
                <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                  Satisfaction
                </span>
                <div
                  style={{
                    'font-size': '24px',
                    'font-weight': 'bold',
                    color: theme().colors.primary,
                  }}
                >
                  {checkIn.reflection?.satisfactionScore ?? '-'}/10
                </div>
              </div>
              <div>
                <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                  Accomplishments
                </span>
                <div
                  style={{
                    'font-size': '24px',
                    'font-weight': 'bold',
                    color: theme().colors.secondary,
                  }}
                >
                  {checkIn.accomplishments?.customAccomplishments?.length ?? 0}
                </div>
              </div>
            </div>

            <Show when={(checkIn.accomplishments?.customAccomplishments?.length ?? 0) > 0}>
              <div
                style={{
                  'margin-top': '12px',
                  'padding-top': '12px',
                  'border-top': `1px solid ${theme().colors.border}`,
                }}
              >
                <ul
                  style={{
                    margin: 0,
                    padding: '0 0 0 20px',
                    color: theme().colors.textMuted,
                    'font-size': '14px',
                  }}
                >
                  <For each={(checkIn.accomplishments?.customAccomplishments ?? []).slice(0, 3)}>
                    {(acc) => <li style={{ 'margin-bottom': '4px' }}>{acc}</li>}
                  </For>
                </ul>
                <Show when={(checkIn.accomplishments?.customAccomplishments?.length ?? 0) > 3}>
                  <p
                    style={{
                      'font-size': '12px',
                      color: theme().colors.textMuted,
                      'margin-top': '8px',
                    }}
                  >
                    +{(checkIn.accomplishments?.customAccomplishments?.length ?? 0) - 3} more
                  </p>
                </Show>
              </div>
            </Show>
          </div>
        )}
      </For>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const JournalView: Component<JournalViewProps> = (props) => {
  const theme = () => props.currentTheme();
  const [showCheckInWizard, setShowCheckInWizard] = createSignal(false);
  const [showQuickLog, setShowQuickLog] = createSignal(false);

  const currentQuarter = getCurrentQuarter();
  const hasCheckInForCurrentQuarter = createMemo(() =>
    prosperStore.state.checkIns.some(
      (ci) => ci.quarter === currentQuarter.quarter && ci.year === currentQuarter.year
    )
  );

  const primaryButtonStyle = () => ({
    background: theme().colors.secondary,
    color: '#FFF',
    border: 'none',
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-weight': '600',
    'font-size': '14px',
  });

  const secondaryButtonStyle = () => ({
    background: 'transparent',
    color: theme().colors.textMuted,
    border: `1px solid ${theme().colors.border}`,
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  return (
    <MobileLayout
      title="Journal"
      theme={props.currentTheme}
      drawerProps={{
        appName: 'Prosper',
        navItems: PROSPER_NAV_ITEMS,
        currentSection: 'journal',
        onNavigate: (section: string) => {
          props.onNavigate(
            section as 'dashboard' | 'your-worth' | 'journal' | 'reviews' | 'export'
          );
        },
        basePath: '/tenure/prosper',
        currentTenureApp: 'prosper',
        onProfileClick: props.onOpenProfile,
        onSettingsClick: props.onOpenSettings,
      }}
    >
      <PageHeader
        subtitle="Document your career achievements and growth"
        theme={props.currentTheme}
      />

      {/* Action Buttons */}
      <div
        data-onboarding-id="tenure-journal-actions"
        style={{ display: 'flex', gap: '12px', 'flex-wrap': 'wrap', 'margin-bottom': '32px' }}
      >
        <button
          onClick={() => setShowCheckInWizard(true)}
          disabled={hasCheckInForCurrentQuarter()}
          style={{
            ...primaryButtonStyle(),
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            opacity: hasCheckInForCurrentQuarter() ? 0.5 : 1,
            cursor: hasCheckInForCurrentQuarter() ? 'not-allowed' : 'pointer',
          }}
        >
          <Show when={hasCheckInForCurrentQuarter()} fallback={<PlusIcon />}>
            <CheckIcon />
          </Show>
          {hasCheckInForCurrentQuarter()
            ? `${currentQuarter.quarter} Complete`
            : `Start ${currentQuarter.quarter} Check-In`}
        </button>

        <button
          onClick={() => setShowQuickLog(true)}
          style={{
            ...secondaryButtonStyle(),
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <PlusIcon />
          Quick Log Accomplishment
        </button>
      </div>

      {/* Modals */}
      <Show when={showCheckInWizard()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            'z-index': 100,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
            'overflow-y': 'auto',
          }}
          onClick={() => setShowCheckInWizard(false)}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <CheckInWizard onClose={() => setShowCheckInWizard(false)} theme={theme} />
          </div>
        </div>
      </Show>

      <Show when={showQuickLog()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            'z-index': 100,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
          }}
          onClick={() => setShowQuickLog(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: theme().colors.surface,
              padding: '24px',
              'border-radius': '16px',
              border: `1px solid ${theme().colors.border}`,
              'max-width': '500px',
              width: '100%',
            }}
          >
            <h3
              style={{
                'font-family': "'Playfair Display', Georgia, serif",
                'font-size': '20px',
                color: theme().colors.text,
                'margin-bottom': '16px',
              }}
            >
              Quick Log Accomplishment
            </h3>
            <QuickAccomplishmentForm onClose={() => setShowQuickLog(false)} theme={theme} />
          </div>
        </div>
      </Show>

      {/* Timeline */}
      <div data-onboarding-id="tenure-journal-timeline">
        <h2
          style={{
            'font-family': "'Playfair Display', Georgia, serif",
            'font-size': '24px',
            color: theme().colors.text,
            'margin-bottom': '16px',
          }}
        >
          Your Journey
        </h2>
        <CheckInTimeline theme={theme} />
      </div>
    </MobileLayout>
  );
};
