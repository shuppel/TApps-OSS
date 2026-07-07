/**
 * SummaryWizard - AI-powered professional summary generator
 *
 * Premium wizard that guides users through creating a professional summary
 * via guided prompts. Features step-by-step flow with AI generation.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, createEffect } from 'solid-js';
import { Modal, ThemeType } from './Modal';
import { Grid, Col, Column } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';
import type { MasterResume } from '../../../../schemas/tenure/prepare.schema';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { logger } from '@shared/auth'
import { GitPullRequest, Sparkle, PencilSimple, Briefcase, ChatText, Code } from 'phosphor-solid';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface SummaryWizardProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: () => ThemeType;
  masterResume: MasterResume | null;
  onGenerated: (summary: string) => void;
  onManualEdit: () => void;
}

interface WizardState {
  selectedOption: 'ai' | 'manual' | null;
  roleTarget: string;
  keyStrengths: string[];
  topAchievement: string;
  yearsOfExperience: string;
  differentiator: string;
  tone: 'professional' | 'conversational' | 'technical';
}

interface GeneratedSummary {
  id: string;
  text: string;
  tone: 'professional' | 'conversational' | 'technical';
}

// ============================================================================
// CONSTANTS
// ============================================================================

const STRENGTH_OPTIONS = [
  { id: 'technical_leadership', label: 'Technical leadership' },
  { id: 'system_architecture', label: 'System architecture' },
  { id: 'ui_ux_design', label: 'UI/UX design' },
  { id: 'mentorship', label: 'Mentorship' },
  { id: 'performance_optimization', label: 'Performance optimization' },
  { id: 'cross_functional', label: 'Cross-functional collaboration' },
  { id: 'problem_solving', label: 'Problem solving' },
  { id: 'communication', label: 'Communication' },
] as const;

const EXPERIENCE_RANGES = [
  { value: '0-2', label: '0-2 years' },
  { value: '3-5', label: '3-5 years' },
  { value: '6-10', label: '6-10 years' },
  { value: '10+', label: '10+ years' },
  { value: '15+', label: '15+ years' },
] as const;

const TONE_OPTIONS = [
  {
    value: 'professional' as const,
    label: 'Professional',
    description: 'Formal, polished, and executive-ready',
    icon: 'briefcase',
  },
  {
    value: 'conversational' as const,
    label: 'Conversational',
    description: 'Friendly, approachable, and authentic',
    icon: 'chat',
  },
  {
    value: 'technical' as const,
    label: 'Technical',
    description: 'Precise, focused on skills and impact',
    icon: 'code',
  },
] as const;

const MAX_STRENGTHS = 3;

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const SummaryWizard: Component<SummaryWizardProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();
  const mutationAccess = canUseMutation();

  // Step management
  const [currentStep, setCurrentStep] = createSignal(0);
  const [isGenerating, setIsGenerating] = createSignal(false);
  const [generationProgress, setGenerationProgress] = createSignal(0);
  const [generatedSummaries, setGeneratedSummaries] = createSignal<GeneratedSummary[]>([]);
  const [showPaywall, setShowPaywall] = createSignal(false);

  // Wizard state
  const [wizardState, setWizardState] = createSignal<WizardState>({
    selectedOption: null,
    roleTarget: '',
    keyStrengths: [],
    topAchievement: '',
    yearsOfExperience: '',
    differentiator: '',
    tone: 'professional',
  });

  // Track whether we've already initialized
  const [hasInitialized, setHasInitialized] = createSignal(false);

  // Reset state when modal opens
  createEffect(() => {
    // Explicitly track dependency at top level for Solid reactivity
    const isOpen = props.isOpen;

    if (!isOpen) {
      // Modal closed - reset tracking state
      setHasInitialized(false);
      return;
    }

    // Modal is open - only initialize once per open
    if (!hasInitialized()) {
      setCurrentStep(0);
      setWizardState({
        selectedOption: null,
        roleTarget: '',
        keyStrengths: [],
        topAchievement: '',
        yearsOfExperience: '',
        differentiator: '',
        tone: 'professional',
      });
      setGeneratedSummaries([]);
      setGenerationProgress(0);
      setIsGenerating(false);
      setShowPaywall(false);
      setHasInitialized(true);
    }
  });

  // Total steps (excluding welcome)
  const TOTAL_STEPS = 6;

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleOptionSelect = (option: 'ai' | 'manual') => {
    if (option === 'manual') {
      props.onManualEdit();
      return;
    }

    // Check AI access
    if (!mutationAccess.allowed) {
      setShowPaywall(true);
      return;
    }

    setWizardState((prev) => ({ ...prev, selectedOption: option }));
    setCurrentStep(1);
  };

  const toggleStrength = (strengthId: string) => {
    setWizardState((prev) => {
      const current = prev.keyStrengths;
      if (current.includes(strengthId)) {
        return { ...prev, keyStrengths: current.filter((s) => s !== strengthId) };
      }
      if (current.length >= MAX_STRENGTHS) {
        return prev; // Already at max
      }
      return { ...prev, keyStrengths: [...current, strengthId] };
    });
  };

  const canProceed = () => {
    const state = wizardState();
    switch (currentStep()) {
      case 1:
        return state.roleTarget.trim().length > 0;
      case 2:
        return state.keyStrengths.length > 0;
      case 3:
        return state.topAchievement.trim().length > 10;
      case 4:
        return state.yearsOfExperience !== '';
      case 5:
        return state.differentiator.trim().length > 10;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (currentStep() < TOTAL_STEPS) {
      setCurrentStep(currentStep() + 1);
    } else {
      handleGenerate();
    }
  };

  const handleBack = () => {
    if (currentStep() > 1) {
      setCurrentStep(currentStep() - 1);
    } else {
      setWizardState((prev) => ({ ...prev, selectedOption: null }));
      setCurrentStep(0);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setCurrentStep(TOTAL_STEPS + 1); // Generating screen

    // Simulate generation progress
    const progressInterval = setInterval(() => {
      setGenerationProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 300);

    try {
      // Call API to generate summaries
      const response = await fetch('/api/resume/generate-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('taco_session_token')}`,
        },
        body: JSON.stringify({
          roleTarget: wizardState().roleTarget,
          keyStrengths: wizardState().keyStrengths,
          topAchievement: wizardState().topAchievement,
          yearsOfExperience: wizardState().yearsOfExperience,
          differentiator: wizardState().differentiator,
          tone: wizardState().tone,
          masterResume: props.masterResume,
        }),
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (!response.ok) {
        throw new Error('Failed to generate summaries');
      }

      const data = await response.json();

      // Format the response into our expected structure
      const summaries: GeneratedSummary[] = data.summaries || [
        {
          id: '1',
          text: `Results-driven ${wizardState().roleTarget.toLowerCase()} with ${wizardState().yearsOfExperience} of experience delivering scalable solutions. ${STRENGTH_OPTIONS.filter(
            (s) => wizardState().keyStrengths.includes(s.id)
          )
            .map((s) => s.label)
            .join(', ')}. ${wizardState().topAchievement}`,
          tone: 'professional',
        },
        {
          id: '2',
          text: `I'm a ${wizardState().roleTarget.toLowerCase()} who loves solving complex problems. With ${wizardState().yearsOfExperience} under my belt, I've learned that ${wizardState().differentiator.toLowerCase()}. My proudest moment? ${wizardState().topAchievement}`,
          tone: 'conversational',
        },
        {
          id: '3',
          text: `${wizardState().roleTarget} specializing in ${STRENGTH_OPTIONS.filter((s) =>
            wizardState().keyStrengths.includes(s.id)
          )
            .map((s) => s.label)
            .join(
              ', '
            )}. ${wizardState().yearsOfExperience} of experience architecting and implementing production systems. ${wizardState().differentiator}`,
          tone: 'technical',
        },
      ];

      setTimeout(() => {
        setGeneratedSummaries(summaries);
        setIsGenerating(false);
        setCurrentStep(TOTAL_STEPS + 2); // Results screen
      }, 400);
    } catch (error) {
      logger.resume.error('Summary generation failed', error);
      clearInterval(progressInterval);

      // Fallback to mock generation for demo/development
      const mockSummaries: GeneratedSummary[] = [
        {
          id: '1',
          text: `Results-driven ${wizardState().roleTarget.toLowerCase()} with ${wizardState().yearsOfExperience} of experience delivering scalable solutions. Expert in ${STRENGTH_OPTIONS.filter(
            (s) => wizardState().keyStrengths.includes(s.id)
          )
            .map((s) => s.label)
            .join(', ')}. ${wizardState().topAchievement}. ${wizardState().differentiator}`,
          tone: 'professional',
        },
        {
          id: '2',
          text: `I'm a ${wizardState().roleTarget.toLowerCase()} who thrives on turning complex challenges into elegant solutions. With ${wizardState().yearsOfExperience} in the field, I've developed deep expertise in ${STRENGTH_OPTIONS.filter(
            (s) => wizardState().keyStrengths.includes(s.id)
          )
            .slice(0, 2)
            .map((s) => s.label.toLowerCase())
            .join(
              ' and '
            )}. My proudest achievement: ${wizardState().topAchievement}. What sets me apart? ${wizardState().differentiator}`,
          tone: 'conversational',
        },
        {
          id: '3',
          text: `${wizardState().roleTarget} with ${wizardState().yearsOfExperience} of hands-on experience. Specialized in ${STRENGTH_OPTIONS.filter(
            (s) => wizardState().keyStrengths.includes(s.id)
          )
            .map((s) => s.label)
            .join(
              ', '
            )}. Proven track record: ${wizardState().topAchievement}. Technical differentiator: ${wizardState().differentiator}`,
          tone: 'technical',
        },
      ];

      setTimeout(() => {
        setGeneratedSummaries(mockSummaries);
        setIsGenerating(false);
        setCurrentStep(TOTAL_STEPS + 2); // Results screen
      }, 400);
    }
  };

  const handleSelectSummary = (summary: GeneratedSummary) => {
    props.onGenerated(summary.text);
  };

  const handleRegenerate = () => {
    setGeneratedSummaries([]);
    handleGenerate();
  };

  // ============================================================================
  // RENDER HELPERS
  // ============================================================================

  const getStepTitle = () => {
    switch (currentStep()) {
      case 0:
        return 'Create Your Summary';
      case 1:
        return 'Target Role';
      case 2:
        return 'Key Strengths';
      case 3:
        return 'Top Achievement';
      case 4:
        return 'Experience Level';
      case 5:
        return 'What Makes You Different?';
      case 6:
        return 'Choose Your Tone';
      case 7:
        return isGenerating() ? 'Generating...' : 'Your Professional Summaries';
      default:
        return 'Summary Wizard';
    }
  };

  const getStepSubtitle = () => {
    switch (currentStep()) {
      case 0:
        return '';
      case 1:
        return 'What role are you targeting?';
      case 2:
        return `Select up to ${MAX_STRENGTHS} strengths that best describe you`;
      case 3:
        return 'Describe your proudest professional accomplishment';
      case 4:
        return 'How many years of experience do you have?';
      case 5:
        return 'What sets you apart from others in your field?';
      case 6:
        return 'Choose the tone that best fits your target role';
      default:
        return '';
    }
  };

  // ============================================================================
  // STEP RENDERERS
  // ============================================================================

  const renderWelcomeStep = () => (
    <Column gap="lg">
      <div
        style={{
          'text-align': 'center',
          padding: isMobile() ? '16px 0' : '24px 0',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            background: `linear-gradient(135deg, ${theme().colors.primary}, ${theme().colors.secondary})`,
            'border-radius': '16px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            margin: '0 auto 20px',
          }}
        >
          <GitPullRequest size={32} color="white" />
        </div>
        <p
          style={{
            color: theme().colors.textMuted,
            'font-size': isMobile() ? mobileTokens.fontSize.base : mobileTokens.fontSize.md,
            'line-height': mobileTokens.lineHeight.relaxed,
            'max-width': '400px',
            margin: '0 auto',
            'font-family': theme().fonts.body,
          }}
        >
          Your professional summary is the first thing recruiters see. Let's craft something
          compelling that highlights your unique value.
        </p>
      </div>

      <Grid columns={1} columnsMd={2} gap="md">
        <Col>
          <button
            onClick={() => handleOptionSelect('ai')}
            style={{
              width: '100%',
              padding: isMobile() ? '20px' : '24px',
              background: `${theme().colors.primary}15`,
              border: `2px solid ${theme().colors.primary}`,
              'border-radius': mobileTokens.radii.lg,
              cursor: 'pointer',
              transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: mobileTokens.spacing.md,
              'text-align': 'center',
              'min-height': mobileTokens.touchTargets.minimum,
            }}
            {...activeTouchStyles(`${theme().colors.primary}15`, `${theme().colors.primary}25`)}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                background: theme().colors.primary,
                'border-radius': mobileTokens.radii.md,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <Sparkle size={20} color="white" weight="fill" />
            </div>
            <div>
              <div
                style={{
                  color: theme().colors.text,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  'font-size': mobileTokens.fontSize.md,
                  'margin-bottom': '4px',
                  'font-family': theme().fonts.body,
                }}
              >
                Guide me with AI
              </div>
              <div
                style={{
                  color: theme().colors.textMuted,
                  'font-size': mobileTokens.fontSize.base,
                  'font-family': theme().fonts.body,
                }}
              >
                Answer a few questions, get 3 tailored summaries
              </div>
            </div>
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '4px',
                padding: '4px 8px',
                background: theme().colors.primary,
                color: theme().colors.background,
                'border-radius': mobileTokens.radii.xs,
                'font-size': mobileTokens.fontSize.sm,
                'font-weight': mobileTokens.fontWeight.semibold,
                'margin-top': '4px',
                'font-family': theme().fonts.body,
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              Premium
            </div>
          </button>
        </Col>
        <Col>
          <button
            onClick={() => handleOptionSelect('manual')}
            style={{
              width: '100%',
              padding: isMobile() ? '20px' : '24px',
              background: theme().colors.background,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': mobileTokens.radii.lg,
              cursor: 'pointer',
              transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: mobileTokens.spacing.md,
              'text-align': 'center',
              'min-height': mobileTokens.touchTargets.minimum,
            }}
            {...activeTouchStyles(theme().colors.background, theme().colors.surface)}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                background: theme().colors.surface,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': mobileTokens.radii.md,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <PencilSimple size={20} color={theme().colors.text} />
            </div>
            <div>
              <div
                style={{
                  color: theme().colors.text,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  'font-size': mobileTokens.fontSize.md,
                  'margin-bottom': '4px',
                  'font-family': theme().fonts.body,
                }}
              >
                Write manually
              </div>
              <div
                style={{
                  color: theme().colors.textMuted,
                  'font-size': mobileTokens.fontSize.base,
                  'font-family': theme().fonts.body,
                }}
              >
                Open the editor and craft your own summary
              </div>
            </div>
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '4px',
                padding: '4px 8px',
                background: theme().colors.background,
                border: `1px solid ${theme().colors.border}`,
                color: theme().colors.textMuted,
                'border-radius': mobileTokens.radii.xs,
                'font-size': mobileTokens.fontSize.sm,
                'font-weight': mobileTokens.fontWeight.medium,
                'margin-top': '4px',
                'font-family': theme().fonts.body,
              }}
            >
              Free
            </div>
          </button>
        </Col>
      </Grid>
    </Column>
  );

  const renderRoleStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>Target Role *</label>
        <input
          type="text"
          value={wizardState().roleTarget}
          onInput={(e) =>
            setWizardState((prev) => ({ ...prev, roleTarget: e.currentTarget.value }))
          }
          placeholder="e.g., Senior Frontend Engineer"
          style={wizardStyles.input(theme(), isMobile())}
        />
      </div>
    </Column>
  );

  const renderStrengthsStep = () => (
    <Column gap="md">
      <div
        style={{
          display: 'flex',
          'flex-wrap': 'wrap',
          gap: '10px',
          'margin-bottom': '8px',
        }}
      >
        <For each={STRENGTH_OPTIONS}>
          {(option) => {
            const isSelected = () => wizardState().keyStrengths.includes(option.id);
            return (
              <button
                onClick={() => toggleStrength(option.id)}
                style={{
                  ...wizardStyles.chip(theme(), isSelected()),
                  'min-height': '40px',
                }}
                {...activeTouchStyles(
                  isSelected() ? `${theme().colors.primary}20` : theme().colors.background,
                  isSelected() ? `${theme().colors.primary}30` : theme().colors.surface
                )}
              >
                <Show when={isSelected()}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </Show>
                {option.label}
              </button>
            );
          }}
        </For>
      </div>
      <p style={wizardStyles.helper(theme())}>
        Selected {wizardState().keyStrengths.length} of {MAX_STRENGTHS}
      </p>
    </Column>
  );

  const renderAchievementStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>Top Achievement *</label>
        <textarea
          value={wizardState().topAchievement}
          onInput={(e) =>
            setWizardState((prev) => ({ ...prev, topAchievement: e.currentTarget.value }))
          }
          placeholder="e.g., Led a team of 5 engineers to rebuild our core payment system, reducing transaction errors by 87% and saving the company $2M annually"
          rows={4}
          style={wizardStyles.textarea(theme(), isMobile())}
        />
        <p style={wizardStyles.helper(theme())}>
          Include numbers if possible: percentages, dollar amounts, time saved, team size, etc.
        </p>
      </div>
    </Column>
  );

  const renderExperienceStep = () => (
    <Column gap="md">
      <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
        <For each={EXPERIENCE_RANGES}>
          {(option) => {
            const isActive = () => wizardState().yearsOfExperience === option.value;
            return (
              <button
                onClick={() =>
                  setWizardState((prev) => ({ ...prev, yearsOfExperience: option.value }))
                }
                style={{
                  ...(isActive()
                    ? wizardStyles.buttonPrimary(theme(), isMobile())
                    : wizardStyles.buttonSecondary(theme(), isMobile())),
                  flex: 1,
                  'min-width': '80px',
                }}
                {...activeTouchStyles(
                  isActive() ? theme().colors.primary : 'transparent',
                  isActive() ? `${theme().colors.primary}CC` : theme().colors.surface
                )}
              >
                {option.label}
              </button>
            );
          }}
        </For>
      </div>
    </Column>
  );

  const renderDifferentiatorStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>What Makes You Different? *</label>
        <textarea
          value={wizardState().differentiator}
          onInput={(e) =>
            setWizardState((prev) => ({ ...prev, differentiator: e.currentTarget.value }))
          }
          placeholder="e.g., I maintain an open-source library with 2k+ stars, speak at conferences, or have deep expertise in healthcare regulations from 5 years at Epic Systems..."
          rows={4}
          style={wizardStyles.textarea(theme(), isMobile())}
        />
        <p style={wizardStyles.helper(theme())}>
          Think about unique skills, experiences, certifications, or perspectives you bring.
        </p>
      </div>
    </Column>
  );

  const renderToneStep = () => (
    <Column gap="md">
      <Grid columns={1} columnsMd={3} gap="md">
        <For each={TONE_OPTIONS}>
          {(option) => {
            const isSelected = () => wizardState().tone === option.value;
            return (
              <Col>
                <button
                  onClick={() => setWizardState((prev) => ({ ...prev, tone: option.value }))}
                  style={{
                    ...(isSelected()
                      ? wizardStyles.cardSelected(theme(), isMobile())
                      : wizardStyles.card(theme(), isMobile())),
                    cursor: 'pointer',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: mobileTokens.spacing.sm,
                    position: 'relative',
                    width: '100%',
                  }}
                  {...activeTouchStyles(
                    isSelected() ? `${theme().colors.primary}15` : theme().colors.background,
                    isSelected() ? `${theme().colors.primary}25` : theme().colors.surface
                  )}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '10px',
                      'margin-bottom': '4px',
                    }}
                  >
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        background: isSelected()
                          ? theme().colors.primary
                          : theme().colors.background,
                        border: `1px solid ${isSelected() ? theme().colors.primary : theme().colors.border}`,
                        'border-radius': mobileTokens.radii.sm,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                      }}
                    >
                      <Show when={option.icon === 'briefcase'}>
                        <Briefcase
                          size={16}
                          color={isSelected() ? 'white' : theme().colors.text}
                          weight="fill"
                        />
                      </Show>
                      <Show when={option.icon === 'chat'}>
                        <ChatText
                          size={16}
                          color={isSelected() ? 'white' : theme().colors.text}
                          weight="fill"
                        />
                      </Show>
                      <Show when={option.icon === 'code'}>
                        <Code
                          size={16}
                          color={isSelected() ? 'white' : theme().colors.text}
                          weight="fill"
                        />
                      </Show>
                    </div>
                    <span
                      style={{
                        'font-weight': mobileTokens.fontWeight.semibold,
                        'font-size': mobileTokens.fontSize.base,
                        color: theme().colors.text,
                        'font-family': theme().fonts.body,
                      }}
                    >
                      {option.label}
                    </span>
                  </div>
                  <p
                    style={{
                      'font-size': mobileTokens.fontSize.sm,
                      color: theme().colors.textMuted,
                      'margin-left': '42px',
                      'text-align': 'left',
                      'font-family': theme().fonts.body,
                      margin: '0 0 0 42px',
                    }}
                  >
                    {option.description}
                  </p>
                  <Show when={isSelected()}>
                    <div
                      style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        width: '20px',
                        height: '20px',
                        background: theme().colors.primary,
                        'border-radius': '50%',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                      }}
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="white"
                        stroke-width="3"
                      >
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    </div>
                  </Show>
                </button>
              </Col>
            );
          }}
        </For>
      </Grid>
    </Column>
  );

  const renderGeneratingStep = () => (
    <Column
      gap="lg"
      style={{
        'align-items': 'center',
        'text-align': 'center',
        padding: isMobile() ? '32px 0' : '48px 0',
      }}
    >
      <div
        style={{
          width: '80px',
          height: '80px',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            border: `3px solid ${theme().colors.background}`,
            'border-radius': '50%',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            border: `3px solid transparent`,
            'border-top-color': theme().colors.primary,
            'border-radius': '50%',
            animation: 'spin 1s linear infinite',
          }}
        />
        <style>{`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>

      <div>
        <h3
          style={{
            margin: '0 0 8px',
            color: theme().colors.text,
            'font-size': mobileTokens.fontSize.lg,
            'font-weight': mobileTokens.fontWeight.semibold,
            'font-family': theme().fonts.body,
          }}
        >
          Crafting your summaries...
        </h3>
        <p
          style={{
            margin: 0,
            color: theme().colors.textMuted,
            'font-size': mobileTokens.fontSize.base,
            'font-family': theme().fonts.body,
          }}
        >
          Our AI is analyzing your inputs and generating tailored options
        </p>
      </div>

      <div style={{ width: '100%', 'max-width': '300px' }}>
        <div style={wizardStyles.progressBar(theme())}>
          <div
            style={{
              ...wizardStyles.progressFill(generationProgress() / 100),
              background: `linear-gradient(90deg, ${theme().colors.primary}, ${theme().colors.secondary})`,
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'font-size': mobileTokens.fontSize.sm,
            color: theme().colors.textMuted,
            'margin-top': '8px',
            'font-family': theme().fonts.body,
          }}
        >
          <span>Analyzing profile</span>
          <span>{Math.round(generationProgress())}%</span>
        </div>
      </div>
    </Column>
  );

  const renderResultsStep = () => (
    <Column gap="lg">
      <div style={{ 'text-align': 'center' }}>
        <h3
          style={{
            margin: '0 0 8px',
            color: theme().colors.text,
            'font-size': mobileTokens.fontSize.lg,
            'font-weight': mobileTokens.fontWeight.semibold,
            'font-family': theme().fonts.body,
          }}
        >
          Choose your favorite
        </h3>
        <p
          style={{
            margin: 0,
            color: theme().colors.textMuted,
            'font-size': mobileTokens.fontSize.base,
            'font-family': theme().fonts.body,
          }}
        >
          Click any summary to use it, or regenerate for more options
        </p>
      </div>

      <For each={generatedSummaries()}>
        {(summary, index) => (
          <div
            style={{
              ...wizardStyles.card(theme(), isMobile()),
              cursor: 'pointer',
              transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
            }}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '10px',
                'margin-bottom': '12px',
              }}
            >
              <span
                style={{
                  ...wizardStyles.badge(
                    theme(),
                    summary.tone === 'professional'
                      ? '#3B82F6'
                      : summary.tone === 'conversational'
                        ? '#10B981'
                        : '#6366F1'
                  ),
                  'font-size': mobileTokens.fontSize.sm,
                  'text-transform': 'uppercase',
                  'border-radius': mobileTokens.radii.xs,
                }}
              >
                {summary.tone}
              </span>
              <span
                style={{
                  color: theme().colors.textMuted,
                  'font-size': mobileTokens.fontSize.sm,
                  'font-family': theme().fonts.body,
                }}
              >
                Option {index() + 1}
              </span>
            </div>
            <p
              style={{
                margin: '0 0 16px',
                color: theme().colors.text,
                'font-size': mobileTokens.fontSize.base,
                'line-height': mobileTokens.lineHeight.relaxed,
                'font-family': theme().fonts.body,
              }}
            >
              {summary.text}
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => handleSelectSummary(summary)}
                style={{ ...wizardStyles.buttonPrimary(theme(), isMobile()), flex: 1 }}
                {...activeTouchStyles(theme().colors.primary, `${theme().colors.primary}CC`)}
              >
                Use This Summary
              </button>
            </div>
          </div>
        )}
      </For>

      <div style={{ display: 'flex', gap: '12px', 'margin-top': '8px' }}>
        <button
          onClick={handleRegenerate}
          style={{ ...wizardStyles.buttonSecondary(theme(), isMobile()), flex: 1 }}
          {...activeTouchStyles('transparent', theme().colors.surface)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
          Regenerate
        </button>
        <button
          onClick={props.onManualEdit}
          style={{ ...wizardStyles.buttonSecondary(theme(), isMobile()), flex: 1 }}
          {...activeTouchStyles('transparent', theme().colors.surface)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          Edit Manually
        </button>
      </div>
    </Column>
  );

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <>
      {/* Paywall Modal */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
      />

      {/* Main Wizard Modal */}
      <Modal
        isOpen={props.isOpen}
        onClose={props.onClose}
        title={getStepTitle()}
        currentTheme={props.currentTheme}
        maxWidth="600px"
      >
        <Column gap="md">
          {/* Progress Bar - shown during wizard steps only */}
          <Show when={currentStep() > 0 && currentStep() <= TOTAL_STEPS}>
            <div style={wizardStyles.progressBar(theme())}>
              <div
                style={{
                  ...wizardStyles.progressFill(currentStep() / TOTAL_STEPS),
                  background: `linear-gradient(90deg, ${theme().colors.primary}, ${theme().colors.secondary})`,
                }}
              />
            </div>
          </Show>

          {/* Step Subtitle */}
          <Show when={getStepSubtitle()}>
            <p
              style={{
                margin: '0 0 8px',
                color: theme().colors.textMuted,
                'font-size': mobileTokens.fontSize.base,
                'font-family': theme().fonts.body,
              }}
            >
              {getStepSubtitle()}
            </p>
          </Show>

          {/* Step Content */}
          <Show when={currentStep() === 0}>{renderWelcomeStep()}</Show>
          <Show when={currentStep() === 1}>{renderRoleStep()}</Show>
          <Show when={currentStep() === 2}>{renderStrengthsStep()}</Show>
          <Show when={currentStep() === 3}>{renderAchievementStep()}</Show>
          <Show when={currentStep() === 4}>{renderExperienceStep()}</Show>
          <Show when={currentStep() === 5}>{renderDifferentiatorStep()}</Show>
          <Show when={currentStep() === 6}>{renderToneStep()}</Show>
          <Show when={currentStep() === TOTAL_STEPS + 1}>{renderGeneratingStep()}</Show>
          <Show when={currentStep() === TOTAL_STEPS + 2}>{renderResultsStep()}</Show>

          {/* Navigation Buttons - shown during wizard steps only */}
          <Show when={currentStep() > 0 && currentStep() <= TOTAL_STEPS}>
            <div
              style={{
                display: 'flex',
                gap: '12px',
                'margin-top': isMobile() ? '8px' : '16px',
                'padding-top': '16px',
                'border-top': `1px solid ${theme().colors.border}`,
              }}
            >
              <button
                onClick={handleBack}
                style={{ ...wizardStyles.buttonSecondary(theme(), isMobile()), flex: 1 }}
                {...activeTouchStyles('transparent', theme().colors.surface)}
              >
                {currentStep() === 1 ? 'Back to Options' : 'Back'}
              </button>
              <button
                onClick={handleNext}
                disabled={!canProceed()}
                style={{
                  ...wizardStyles.buttonPrimary(theme(), isMobile()),
                  flex: 2,
                  opacity: canProceed() ? 1 : 0.5,
                  cursor: canProceed() ? 'pointer' : 'not-allowed',
                }}
                {...activeTouchStyles(theme().colors.primary, `${theme().colors.primary}CC`)}
              >
                {currentStep() === TOTAL_STEPS ? 'Generate Summaries' : 'Continue'}
              </button>
            </div>
          </Show>
        </Column>
      </Modal>
    </>
  );
};

export default SummaryWizard;
