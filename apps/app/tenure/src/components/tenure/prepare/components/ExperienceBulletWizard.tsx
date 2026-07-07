/**
 * ExperienceBulletWizard - AI-powered STAR-method bullet point generator
 *
 * Premium wizard that guides users through transforming basic job descriptions
 * into impactful STAR-method (Situation, Task, Action, Result) bullet points
 * with AI assistance.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, JSX, createEffect } from 'solid-js';
import {
  Rocket,
  PencilSimple,
  Lightning,
  Target,
  ChartBar,
  Users,
  Check,
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  MagicWand,
  Star,
  Crown,
  Globe,
  Buildings,
} from 'phosphor-solid';
import { Modal, ThemeType } from './Modal';
import { Grid, Col, Column, Row } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';
import type { WorkExperience } from '../../../../schemas/tenure/common.schema';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { logger } from '@shared/auth'

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface ExperienceBulletWizardProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: () => ThemeType;
  experience: WorkExperience;
  onSave: (bullets: string[]) => void;
  onManualEdit?: () => void;
}

interface WizardState {
  selectedOption: 'ai' | 'manual' | null;
  roleContext: string;
  responsibilities: string[];
  wins: string;
  metrics: {
    users?: string;
    improvement?: string;
    savings?: string;
    teamSize?: string;
  };
  impactScope: 'team' | 'department' | 'company' | 'industry' | null;
}

interface BulletPointSet {
  id: string;
  focus: 'leadership' | 'technical' | 'results';
  bullets: string[];
}

// ============================================================================
// CONSTANTS
// ============================================================================

const RESPONSIBILITY_OPTIONS = [
  { id: 'led_team', label: 'Led team' },
  { id: 'built_features', label: 'Built features' },
  { id: 'managed_projects', label: 'Managed projects' },
  { id: 'architected_systems', label: 'Architected systems' },
  { id: 'optimized_performance', label: 'Optimized performance' },
  { id: 'mentored_juniors', label: 'Mentored juniors' },
  { id: 'client_relationships', label: 'Client relationships' },
  { id: 'data_analysis', label: 'Data analysis' },
  { id: 'security_compliance', label: 'Security/compliance' },
  { id: 'process_improvement', label: 'Process improvement' },
] as const;

const IMPACT_SCOPE_OPTIONS = [
  {
    value: 'team' as const,
    label: 'Team-level',
    description: 'Impacted my immediate team',
    icon: Users,
  },
  {
    value: 'department' as const,
    label: 'Department-level',
    description: 'Impacted my department',
    icon: Buildings,
  },
  {
    value: 'company' as const,
    label: 'Company-wide',
    description: 'Impacted the entire company',
    icon: Crown,
  },
  {
    value: 'industry' as const,
    label: 'Industry/External',
    description: 'Industry or external impact',
    icon: Globe,
  },
] as const;

const MAX_RESPONSIBILITIES = 5;

const STAR_EXAMPLE = {
  weak: 'Responsible for leading the engineering team and delivering projects on time.',
  strong:
    'Led cross-functional team of 8 engineers to rebuild core payment platform (S/T), architecting new microservices infrastructure (A), resulting in 40% faster checkout and $2.3M additional annual revenue (R).',
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const ExperienceBulletWizard: Component<ExperienceBulletWizardProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();
  const mutationAccess = canUseMutation();

  // Step management
  const [currentStep, setCurrentStep] = createSignal(0);
  const [isGenerating, setIsGenerating] = createSignal(false);
  const [generationProgress, setGenerationProgress] = createSignal(0);
  const [showPaywall, setShowPaywall] = createSignal(false);
  const [bulletSets, setBulletSets] = createSignal<BulletPointSet[]>([]);
  const [editingBullet, setEditingBullet] = createSignal<{
    setId: string;
    bulletIndex: number;
  } | null>(null);

  // Wizard state
  const [wizardState, setWizardState] = createSignal<WizardState>({
    selectedOption: null,
    roleContext: '',
    responsibilities: [],
    wins: '',
    metrics: {},
    impactScope: null,
  });

  // Track whether we've already initialized
  const [hasInitialized, setHasInitialized] = createSignal(false);

  // Reset state when modal opens
  createEffect(() => {
    // Explicitly track dependencies at top level for Solid reactivity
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
        roleContext: '',
        responsibilities: [],
        wins: '',
        metrics: {},
        impactScope: null,
      });
      setBulletSets([]);
      setGenerationProgress(0);
      setIsGenerating(false);
      setShowPaywall(false);
      setEditingBullet(null);
      setHasInitialized(true);
    }
  });

  // Total steps (excluding welcome)
  const TOTAL_STEPS = 5;

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleOptionSelect = (option: 'ai' | 'manual') => {
    if (option === 'manual') {
      props.onManualEdit?.();
      props.onClose();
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

  const toggleResponsibility = (respId: string) => {
    setWizardState((prev) => {
      const current = prev.responsibilities;
      if (current.includes(respId)) {
        return { ...prev, responsibilities: current.filter((r) => r !== respId) };
      }
      if (current.length >= MAX_RESPONSIBILITIES) {
        return prev; // Already at max
      }
      return { ...prev, responsibilities: [...current, respId] };
    });
  };

  const canProceed = () => {
    const state = wizardState();
    switch (currentStep()) {
      case 1:
        return state.roleContext.trim().length > 10;
      case 2:
        return state.responsibilities.length > 0;
      case 3:
        return state.wins.trim().length > 10;
      case 4:
        return state.impactScope !== null;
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

  const buildGenerationPrompt = (): string => {
    const state = wizardState();
    const exp = props.experience;

    const responsibilitiesText = state.responsibilities
      .map((id) => RESPONSIBILITY_OPTIONS.find((r) => r.id === id)?.label)
      .filter(Boolean)
      .join(', ');

    const metricsText = Object.entries(state.metrics)
      .filter(([, value]) => value?.trim())
      .map(([key, value]) => {
        const labels: Record<string, string> = {
          users: 'Users/customers',
          improvement: 'Improvement',
          savings: 'Savings',
          teamSize: 'Team size',
        };
        return `${labels[key]}: ${value}`;
      })
      .join('\n');

    return `Transform these job responsibilities into 3 sets of STAR-method bullet points:

ROLE: ${exp.title} at ${exp.company}
RESPONSIBILITIES: ${responsibilitiesText}
CONTEXT: ${state.roleContext}
WINS: ${state.wins}
METRICS:
${metricsText}
IMPACT: ${state.impactScope}

Create 3 variants:
1. LEADERSHIP FOCUS - Emphasize team leadership, mentoring, collaboration
2. TECHNICAL FOCUS - Emphasize technical skills, architecture, tools
3. RESULTS FOCUS - Emphasize quantified outcomes, business impact

Each bullet should:
- Start with strong action verb
- Include specific metric when possible
- Show clear before/after or scope
- Be 1-2 lines max
- Follow STAR method

Return JSON with 3 arrays of bullets.`;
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
        return prev + Math.random() * 12;
      });
    }, 300);

    try {
      const response = await fetch('/api/resume/generate-bullets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('taco_session_token')}`,
        },
        body: JSON.stringify({
          prompt: buildGenerationPrompt(),
          experienceId: props.experience.id,
        }),
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (!response.ok) {
        throw new Error('Failed to generate bullet points');
      }

      const data = await response.json();

      const generatedSets: BulletPointSet[] = data.bulletSets || generateMockBulletSets();

      setTimeout(() => {
        setBulletSets(generatedSets);
        setIsGenerating(false);
        setCurrentStep(TOTAL_STEPS + 2); // Results screen
      }, 400);
    } catch (error) {
      logger.resume.error('Bullet generation failed', error);
      clearInterval(progressInterval);

      // Fallback to mock generation
      const mockSets = generateMockBulletSets();

      setTimeout(() => {
        setBulletSets(mockSets);
        setIsGenerating(false);
        setCurrentStep(TOTAL_STEPS + 2);
      }, 400);
    }
  };

  const generateMockBulletSets = (): BulletPointSet[] => {
    const state = wizardState();
    const exp = props.experience;

    return [
      {
        id: '1',
        focus: 'leadership',
        bullets: [
          `Led cross-functional team of ${state.metrics.teamSize || '6'} engineers to deliver ${state.responsibilities.includes('built_features') ? 'major platform features' : 'strategic initiatives'}, mentoring 3 junior developers to promotion readiness`,
          `Orchestrated ${state.impactScope === 'company' ? 'company-wide' : 'department'} rollout of new processes, achieving 95% team adoption within 2 months`,
          `Championed collaborative culture by establishing code review practices that reduced bugs by 40%`,
          `${state.wins.substring(0, 60)}...`,
        ],
      },
      {
        id: '2',
        focus: 'technical',
        bullets: [
          `Architected scalable ${exp.title.toLowerCase().includes('frontend') ? 'React' : 'microservices'} solution processing ${state.metrics.users || '1M+'} requests daily`,
          `Implemented performance optimizations resulting in ${state.metrics.improvement || '35% faster'} load times`,
          `Built automated CI/CD pipeline reducing deployment time from days to hours`,
          `Designed fault-tolerant system achieving 99.9% uptime over 12 months`,
        ],
      },
      {
        id: '3',
        focus: 'results',
        bullets: [
          `Drove ${state.metrics.improvement || '40% revenue growth'} by launching customer-facing features adopted by ${state.metrics.users || '50,000+ users'}`,
          `Reduced operational costs by ${state.metrics.savings || '$500K annually'} through process automation`,
          `Accelerated time-to-market by 3x, enabling company to capture ${state.impactScope === 'industry' ? 'industry-leading' : 'competitive'} market position`,
          `Delivered ${state.wins.substring(0, 50)}...`,
        ],
      },
    ];
  };

  const handleSelectSet = (set: BulletPointSet) => {
    props.onSave(set.bullets);
    props.onClose();
  };

  const handleRegenerate = () => {
    setBulletSets([]);
    handleGenerate();
  };

  const handleEditBullet = (setId: string, bulletIndex: number, newText: string) => {
    setBulletSets((sets) =>
      sets.map((set) =>
        set.id === setId
          ? {
              ...set,
              bullets: set.bullets.map((b, i) => (i === bulletIndex ? newText : b)),
            }
          : set
      )
    );
    setEditingBullet(null);
  };

  // ============================================================================
  // STEP RENDERERS
  // ============================================================================

  const renderWelcomeStep = () => (
    <Column gap="lg">
      {/* STAR Method Explanation */}
      <div
        style={{
          padding: isMobile() ? mobileTokens.spacing.lg : '20px',
          background: `${theme().colors.primary}10`,
          'border-radius': mobileTokens.radii.lg,
          border: `1px solid ${theme().colors.primary}30`,
        }}
      >
        <h4
          style={{
            margin: '0 0 12px',
            'font-size': mobileTokens.fontSize.base,
            'font-weight': mobileTokens.fontWeight.semibold,
            color: theme().colors.primary,
            display: 'flex',
            'align-items': 'center',
            gap: mobileTokens.spacing.sm,
            'font-family': theme().fonts.body,
          }}
        >
          <Target size={18} weight="fill" />
          The STAR Method
        </h4>
        <p
          style={{
            margin: '0 0 12px',
            'font-size': mobileTokens.fontSize.sm,
            color: theme().colors.textMuted,
            'line-height': mobileTokens.lineHeight.normal,
            'font-family': theme().fonts.body,
          }}
        >
          Transform vague responsibilities into compelling achievements using:
        </p>
        <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
          <For each={['Situation', 'Task', 'Action', 'Result']}>
            {(word) => (
              <span
                style={{
                  padding: `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                  background: `${theme().colors.primary}20`,
                  color: theme().colors.primary,
                  'border-radius': mobileTokens.radii.sm,
                  'font-size': mobileTokens.fontSize.sm,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  'font-family': theme().fonts.body,
                }}
              >
                {word}
              </span>
            )}
          </For>
        </div>
      </div>

      {/* Before/After Example */}
      <div>
        <h4
          style={{
            margin: '0 0 12px',
            'font-size': mobileTokens.fontSize.sm,
            'font-weight': mobileTokens.fontWeight.semibold,
            color: theme().colors.textMuted,
            'font-family': theme().fonts.body,
          }}
        >
          See the difference
        </h4>
        <div
          style={{
            padding: mobileTokens.spacing.lg,
            background: `${theme().colors.error}10`,
            'border-radius': mobileTokens.radii.md,
            'border-left': `3px solid ${theme().colors.error}`,
            'margin-bottom': '12px',
          }}
        >
          <div
            style={{
              'font-size': mobileTokens.fontSize.xs,
              color: theme().colors.error,
              'font-weight': mobileTokens.fontWeight.semibold,
              'text-transform': 'uppercase',
              'margin-bottom': '6px',
              'font-family': theme().fonts.body,
            }}
          >
            Weak
          </div>
          <p
            style={{
              margin: 0,
              'font-size': mobileTokens.fontSize.base,
              color: theme().colors.text,
              'font-family': theme().fonts.body,
            }}
          >
            {STAR_EXAMPLE.weak}
          </p>
        </div>
        <div
          style={{
            padding: mobileTokens.spacing.lg,
            background: `${theme().colors.success}10`,
            'border-radius': mobileTokens.radii.md,
            'border-left': `3px solid ${theme().colors.success}`,
          }}
        >
          <div
            style={{
              'font-size': mobileTokens.fontSize.xs,
              color: theme().colors.success,
              'font-weight': mobileTokens.fontWeight.semibold,
              'text-transform': 'uppercase',
              'margin-bottom': '6px',
              'font-family': theme().fonts.body,
            }}
          >
            Strong
          </div>
          <p
            style={{
              margin: 0,
              'font-size': mobileTokens.fontSize.base,
              color: theme().colors.text,
              'font-family': theme().fonts.body,
            }}
          >
            {STAR_EXAMPLE.strong}
          </p>
        </div>
      </div>

      {/* Options */}
      <Grid columns={1} columnsMd={2} gap="md">
        <Col>
          <button
            onClick={() => handleOptionSelect('ai')}
            {...activeTouchStyles(`${theme().colors.primary}15`, `${theme().colors.primary}25`)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.background = `${theme().colors.primary}25`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.background = `${theme().colors.primary}15`;
            }}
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
              'font-family': theme().fonts.body,
            }}
          >
            <div
              style={{
                width: isMobile() ? mobileTokens.touchTargets.minimum : '40px',
                height: isMobile() ? mobileTokens.touchTargets.minimum : '40px',
                background: theme().colors.primary,
                'border-radius': mobileTokens.radii.md,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <Rocket size={20} color="white" weight="fill" />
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
                AI Guide
              </div>
              <div
                style={{
                  color: theme().colors.textMuted,
                  'font-size': mobileTokens.fontSize.sm,
                  'font-family': theme().fonts.body,
                }}
              >
                Answer questions, get 3 bullet point sets
              </div>
            </div>
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: mobileTokens.spacing.xs,
                padding: `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                background: theme().colors.primary,
                color: theme().colors.background,
                'border-radius': mobileTokens.radii.sm,
                'font-size': mobileTokens.fontSize.xs,
                'font-weight': mobileTokens.fontWeight.semibold,
                'margin-top': '4px',
                'font-family': theme().fonts.body,
              }}
            >
              <Star size={10} weight="fill" />
              Premium
            </div>
          </button>
        </Col>
        <Col>
          <button
            onClick={() => handleOptionSelect('manual')}
            {...activeTouchStyles(theme().colors.background, `${theme().colors.primary}10`)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = theme().colors.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.borderColor = theme().colors.border;
            }}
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
              'font-family': theme().fonts.body,
            }}
          >
            <div
              style={{
                width: isMobile() ? mobileTokens.touchTargets.minimum : '40px',
                height: isMobile() ? mobileTokens.touchTargets.minimum : '40px',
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
                Manual
              </div>
              <div
                style={{
                  color: theme().colors.textMuted,
                  'font-size': mobileTokens.fontSize.sm,
                  'font-family': theme().fonts.body,
                }}
              >
                Open editor and craft your own bullets
              </div>
            </div>
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: mobileTokens.spacing.xs,
                padding: `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                background: theme().colors.background,
                border: `1px solid ${theme().colors.border}`,
                color: theme().colors.textMuted,
                'border-radius': mobileTokens.radii.sm,
                'font-size': mobileTokens.fontSize.xs,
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

  const renderRoleContextStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>
          <Lightning size={16} style={{ display: 'inline', 'margin-right': '6px' }} />
          What was your primary responsibility in this role?
        </label>
        <textarea
          value={wizardState().roleContext}
          onInput={(e) =>
            setWizardState((prev) => ({ ...prev, roleContext: e.currentTarget.value }))
          }
          placeholder="e.g., I was the lead frontend engineer responsible for rebuilding the customer dashboard, managing a team of 3 developers, and shipping features that directly impacted revenue..."
          rows={4}
          style={wizardStyles.textarea(theme(), isMobile())}
        />
        <p style={wizardStyles.helper(theme())}>
          Focus on your main accountability, not everything you did
        </p>
      </div>
    </Column>
  );

  const renderResponsibilitiesStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>
          <Check size={16} style={{ display: 'inline', 'margin-right': '6px' }} />
          Select 3-5 key responsibilities
        </label>
        <div
          style={{
            display: 'flex',
            'flex-wrap': 'wrap',
            gap: '8px',
            'margin-top': '8px',
          }}
        >
          <For each={RESPONSIBILITY_OPTIONS}>
            {(option) => {
              const isSelected = () => wizardState().responsibilities.includes(option.id);
              return (
                <button
                  type="button"
                  onClick={() => toggleResponsibility(option.id)}
                  style={
                    {
                      ...wizardStyles.chip(theme(), isSelected()),
                      'min-height': '40px',
                    } as JSX.CSSProperties
                  }
                  {...activeTouchStyles(
                    isSelected() ? `${theme().colors.primary}20` : theme().colors.background,
                    isSelected() ? `${theme().colors.primary}30` : `${theme().colors.primary}10`
                  )}
                >
                  <Show when={isSelected()}>
                    <Check size={14} weight="bold" />
                  </Show>
                  {option.label}
                </button>
              );
            }}
          </For>
        </div>
        <p style={wizardStyles.helper(theme())}>
          Selected {wizardState().responsibilities.length} of {MAX_RESPONSIBILITIES}
        </p>
      </div>
    </Column>
  );

  const renderWinsStep = () => (
    <Column gap="lg">
      <div>
        <label style={wizardStyles.label(theme())}>
          <Star size={16} style={{ display: 'inline', 'margin-right': '6px' }} />
          What are you most proud of in this role?
        </label>
        <textarea
          value={wizardState().wins}
          onInput={(e) => setWizardState((prev) => ({ ...prev, wins: e.currentTarget.value }))}
          placeholder="Describe your proudest achievement..."
          rows={4}
          style={wizardStyles.textarea(theme(), isMobile())}
        />
      </div>

      {/* Metrics Prompts */}
      <div
        style={{
          padding: isMobile() ? mobileTokens.spacing.lg : '20px',
          background: theme().colors.background,
          'border-radius': mobileTokens.radii.lg,
          border: `1px solid ${theme().colors.border}`,
        }}
      >
        <h4
          style={{
            margin: '0 0 16px',
            'font-size': mobileTokens.fontSize.sm,
            'font-weight': mobileTokens.fontWeight.semibold,
            color: theme().colors.textMuted,
            'font-family': theme().fonts.body,
          }}
        >
          <ChartBar size={16} style={{ display: 'inline', 'margin-right': '6px' }} />
          Can you quantify any of these?
        </h4>

        <Column gap="md">
          <div>
            <label
              style={{
                ...wizardStyles.label(theme()),
                'font-size': mobileTokens.fontSize.sm,
                'margin-bottom': '6px',
              }}
            >
              How many users/customers did you serve?
            </label>
            <input
              type="text"
              value={wizardState().metrics.users || ''}
              onInput={(e) =>
                setWizardState((prev) => ({
                  ...prev,
                  metrics: { ...prev.metrics, users: e.currentTarget.value },
                }))
              }
              placeholder="e.g., 50,000 monthly active users"
              style={wizardStyles.input(theme(), isMobile())}
            />
          </div>

          <div>
            <label
              style={{
                ...wizardStyles.label(theme()),
                'font-size': mobileTokens.fontSize.sm,
                'margin-bottom': '6px',
              }}
            >
              What percentage improvement did you achieve?
            </label>
            <input
              type="text"
              value={wizardState().metrics.improvement || ''}
              onInput={(e) =>
                setWizardState((prev) => ({
                  ...prev,
                  metrics: { ...prev.metrics, improvement: e.currentTarget.value },
                }))
              }
              placeholder="e.g., 40% faster load times"
              style={wizardStyles.input(theme(), isMobile())}
            />
          </div>

          <div>
            <label
              style={{
                ...wizardStyles.label(theme()),
                'font-size': mobileTokens.fontSize.sm,
                'margin-bottom': '6px',
              }}
            >
              How much time/money did you save?
            </label>
            <input
              type="text"
              value={wizardState().metrics.savings || ''}
              onInput={(e) =>
                setWizardState((prev) => ({
                  ...prev,
                  metrics: { ...prev.metrics, savings: e.currentTarget.value },
                }))
              }
              placeholder="e.g., $500K annually"
              style={wizardStyles.input(theme(), isMobile())}
            />
          </div>

          <div>
            <label
              style={{
                ...wizardStyles.label(theme()),
                'font-size': mobileTokens.fontSize.sm,
                'margin-bottom': '6px',
              }}
            >
              How many people did you lead/manage?
            </label>
            <input
              type="text"
              value={wizardState().metrics.teamSize || ''}
              onInput={(e) =>
                setWizardState((prev) => ({
                  ...prev,
                  metrics: { ...prev.metrics, teamSize: e.currentTarget.value },
                }))
              }
              placeholder="e.g., 8 engineers"
              style={wizardStyles.input(theme(), isMobile())}
            />
          </div>
        </Column>
      </div>
    </Column>
  );

  const renderImpactStep = () => (
    <Column gap="md">
      <label style={wizardStyles.label(theme())}>
        <Globe size={16} style={{ display: 'inline', 'margin-right': '6px' }} />
        What was the scope of your impact?
      </label>

      <Grid columns={1} columnsMd={2} gap="md">
        <For each={IMPACT_SCOPE_OPTIONS}>
          {(option) => {
            const Icon = option.icon;
            const isSelected = () => wizardState().impactScope === option.value;

            return (
              <Col>
                <button
                  onClick={() => setWizardState((prev) => ({ ...prev, impactScope: option.value }))}
                  {...activeTouchStyles(
                    isSelected() ? `${theme().colors.primary}15` : theme().colors.background,
                    isSelected() ? `${theme().colors.primary}25` : `${theme().colors.primary}10`
                  )}
                  style={{
                    width: '100%',
                    padding: isMobile() ? mobileTokens.spacing.lg : '20px',
                    background: isSelected()
                      ? `${theme().colors.primary}15`
                      : theme().colors.background,
                    border: `2px solid ${isSelected() ? theme().colors.primary : theme().colors.border}`,
                    'border-radius': mobileTokens.radii.lg,
                    cursor: 'pointer',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: mobileTokens.spacing.sm,
                    'text-align': 'left',
                    'font-family': theme().fonts.body,
                  }}
                >
                  <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: isMobile() ? mobileTokens.touchTargets.minimum : '36px',
                        height: isMobile() ? mobileTokens.touchTargets.minimum : '36px',
                        background: isSelected() ? theme().colors.primary : theme().colors.surface,
                        'border-radius': mobileTokens.radii.sm,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                      }}
                    >
                      <Icon
                        size={20}
                        color={isSelected() ? 'white' : theme().colors.text}
                        weight={isSelected() ? 'fill' : 'regular'}
                      />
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
                      margin: 0,
                      'font-size': mobileTokens.fontSize.sm,
                      color: theme().colors.textMuted,
                      'padding-left': isMobile() ? mobileTokens.touchTargets.minimum : '48px',
                      'font-family': theme().fonts.body,
                    }}
                  >
                    {option.description}
                  </p>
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
          Crafting bullet point variants...
        </h3>
        <p
          style={{
            margin: 0,
            color: theme().colors.textMuted,
            'font-size': mobileTokens.fontSize.base,
            'font-family': theme().fonts.body,
          }}
        >
          Our AI is transforming your inputs into STAR-method bullets
        </p>
      </div>

      <div style={{ width: '100%', 'max-width': '300px' }}>
        <div style={wizardStyles.progressBar(theme())}>
          <div
            style={{
              ...wizardStyles.progressFill(generationProgress() / 100),
              width: '100%',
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
          <span>Analyzing role</span>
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
          Choose your bullet point set
        </h3>
        <p
          style={{
            margin: 0,
            color: theme().colors.textMuted,
            'font-size': mobileTokens.fontSize.base,
            'font-family': theme().fonts.body,
          }}
        >
          Each set emphasizes a different aspect of your experience
        </p>
      </div>

      <For each={bulletSets()}>
        {(set) => {
          const focusLabels: Record<string, { label: string; color: string }> = {
            leadership: { label: 'Leadership Focus', color: '#8B5CF6' },
            technical: { label: 'Technical Focus', color: '#06B6D4' },
            results: { label: 'Results Focus', color: '#10B981' },
          };
          const focus = focusLabels[set.focus];

          return (
            <div
              style={{
                padding: isMobile() ? mobileTokens.spacing.lg : '20px',
                background: theme().colors.background,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': mobileTokens.radii.lg,
              }}
            >
              {/* Set Header */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  'margin-bottom': '16px',
                  'flex-wrap': 'wrap',
                  gap: '10px',
                }}
              >
                <span
                  style={{
                    padding: `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                    background: `${focus.color}20`,
                    color: focus.color,
                    'border-radius': mobileTokens.radii.xs,
                    'font-size': mobileTokens.fontSize.sm,
                    'font-weight': mobileTokens.fontWeight.semibold,
                    'text-transform': 'uppercase',
                    'font-family': theme().fonts.body,
                  }}
                >
                  {focus.label}
                </span>
                <button
                  onClick={() => handleSelectSet(set)}
                  {...activeTouchStyles(theme().colors.primary, theme().colors.secondary)}
                  style={{
                    ...wizardStyles.buttonPrimary(theme(), isMobile()),
                    padding: '8px 16px',
                    'border-radius': '6px',
                    'font-size': mobileTokens.fontSize.sm,
                  }}
                >
                  <Check size={14} weight="bold" />
                  Use this set
                </button>
              </div>

              {/* Bullets */}
              <ul
                style={{
                  margin: 0,
                  padding: 0,
                  'list-style': 'none',
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: '10px',
                }}
              >
                <For each={set.bullets}>
                  {(bullet, index) => (
                    <li
                      style={{
                        padding: '12px 14px',
                        background: theme().colors.surface,
                        'border-radius': '8px',
                        display: 'flex',
                        gap: '10px',
                        'align-items': 'flex-start',
                      }}
                    >
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          background: focus.color,
                          'border-radius': '50%',
                          'margin-top': '8px',
                          'flex-shrink': 0,
                        }}
                      />
                      <Show
                        when={
                          editingBullet()?.setId === set.id &&
                          editingBullet()?.bulletIndex === index()
                        }
                        fallback={
                          <span
                            style={{
                              flex: 1,
                              'font-size': mobileTokens.fontSize.base,
                              color: theme().colors.text,
                              'line-height': mobileTokens.lineHeight.normal,
                              'font-family': theme().fonts.body,
                            }}
                          >
                            {bullet}
                          </span>
                        }
                      >
                        <textarea
                          value={bullet}
                          onBlur={(e) => handleEditBullet(set.id, index(), e.currentTarget.value)}
                          style={{
                            ...wizardStyles.textarea(theme(), isMobile(), 60),
                            flex: 1,
                          }}
                          autofocus
                        />
                      </Show>
                      <button
                        onClick={() => setEditingBullet({ setId: set.id, bulletIndex: index() })}
                        {...activeTouchStyles('transparent', `${theme().colors.primary}15`)}
                        style={{
                          padding: '12px',
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          color: theme().colors.textMuted,
                          'flex-shrink': 0,
                          'border-radius': '4px',
                          'min-width': mobileTokens.touchTargets.minimum,
                          'min-height': mobileTokens.touchTargets.minimum,
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                        }}
                        title="Edit bullet"
                      >
                        <PencilSimple size={14} />
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </div>
          );
        }}
      </For>

      {/* Actions */}
      <Row gap="md" style={{ 'margin-top': '8px' }}>
        <button
          onClick={handleRegenerate}
          {...activeTouchStyles('transparent', `${theme().colors.primary}10`)}
          style={{ ...wizardStyles.buttonSecondary(theme(), isMobile()), flex: 1 }}
        >
          <ArrowsClockwise size={18} />
          Regenerate
        </button>
        <button
          onClick={props.onManualEdit}
          {...activeTouchStyles('transparent', `${theme().colors.primary}10`)}
          style={{ ...wizardStyles.buttonSecondary(theme(), isMobile()), flex: 1 }}
        >
          <PencilSimple size={18} />
          Edit Manually
        </button>
      </Row>
    </Column>
  );

  // ============================================================================
  // NAVIGATION
  // ============================================================================

  const getStepTitle = () => {
    switch (currentStep()) {
      case 0:
        return 'Enhance Experience Bullets';
      case 1:
        return 'Role Context';
      case 2:
        return 'Key Responsibilities';
      case 3:
        return 'Wins & Metrics';
      case 4:
        return 'Impact Scope';
      case 5:
        return 'Review & Generate';
      case 6:
        return isGenerating() ? 'Generating...' : 'Your Bullet Points';
      default:
        return 'Bullet Point Wizard';
    }
  };

  const getStepSubtitle = () => {
    switch (currentStep()) {
      case 1:
        return 'Describe your primary responsibility';
      case 2:
        return 'Select your main duties';
      case 3:
        return 'Share your proudest moments';
      case 4:
        return 'How far did your impact reach?';
      case 5:
        return 'Review your inputs before generating';
      default:
        return '';
    }
  };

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
        maxWidth="680px"
      >
        <Column gap="md">
          {/* Progress Bar - shown during wizard steps only */}
          <Show when={currentStep() > 0 && currentStep() <= TOTAL_STEPS}>
            <div style={wizardStyles.progressBar(theme())}>
              <div
                style={{
                  ...wizardStyles.progressFill(currentStep() / TOTAL_STEPS),
                  width: '100%',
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

          {/* Experience Context Card (shown on steps 1-5) */}
          <Show when={currentStep() > 0 && currentStep() <= TOTAL_STEPS}>
            <div
              style={{
                padding: '12px 16px',
                background: `${theme().colors.primary}08`,
                'border-radius': '8px',
                'border-left': `3px solid ${theme().colors.primary}`,
                'margin-bottom': '8px',
              }}
            >
              <span
                style={{
                  'font-size': mobileTokens.fontSize.sm,
                  color: theme().colors.textMuted,
                  'font-weight': mobileTokens.fontWeight.medium,
                  'font-family': theme().fonts.body,
                }}
              >
                Enhancing:{' '}
              </span>
              <span
                style={{
                  'font-size': mobileTokens.fontSize.base,
                  color: theme().colors.text,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  'font-family': theme().fonts.body,
                }}
              >
                {props.experience.title} at {props.experience.company}
              </span>
            </div>
          </Show>

          {/* Step Content */}
          <Show when={currentStep() === 0}>{renderWelcomeStep()}</Show>
          <Show when={currentStep() === 1}>{renderRoleContextStep()}</Show>
          <Show when={currentStep() === 2}>{renderResponsibilitiesStep()}</Show>
          <Show when={currentStep() === 3}>{renderWinsStep()}</Show>
          <Show when={currentStep() === 4}>{renderImpactStep()}</Show>
          <Show when={currentStep() === 5}>
            <Column gap="md">
              {/* Review Card */}
              <div
                style={{
                  padding: '20px',
                  background: theme().colors.background,
                  'border-radius': mobileTokens.radii.lg,
                  border: `1px solid ${theme().colors.border}`,
                }}
              >
                <h4
                  style={{
                    margin: '0 0 16px',
                    'font-size': mobileTokens.fontSize.base,
                    'font-weight': mobileTokens.fontWeight.semibold,
                    color: theme().colors.text,
                    'font-family': theme().fonts.body,
                  }}
                >
                  <Check size={16} style={{ display: 'inline', 'margin-right': '8px' }} />
                  Ready to generate
                </h4>
                <Column gap="sm">
                  <div
                    style={{
                      'font-size': mobileTokens.fontSize.base,
                      color: theme().colors.textMuted,
                      'font-family': theme().fonts.body,
                    }}
                  >
                    <strong
                      style={{ color: theme().colors.text, 'font-family': theme().fonts.body }}
                    >
                      Role:
                    </strong>{' '}
                    {wizardState().roleContext.substring(0, 80)}...
                  </div>
                  <div
                    style={{
                      'font-size': mobileTokens.fontSize.base,
                      color: theme().colors.textMuted,
                      'font-family': theme().fonts.body,
                    }}
                  >
                    <strong
                      style={{ color: theme().colors.text, 'font-family': theme().fonts.body }}
                    >
                      Responsibilities:
                    </strong>{' '}
                    {wizardState().responsibilities.length} selected
                  </div>
                  <div
                    style={{
                      'font-size': mobileTokens.fontSize.base,
                      color: theme().colors.textMuted,
                      'font-family': theme().fonts.body,
                    }}
                  >
                    <strong
                      style={{ color: theme().colors.text, 'font-family': theme().fonts.body }}
                    >
                      Impact:
                    </strong>{' '}
                    {IMPACT_SCOPE_OPTIONS.find((o) => o.value === wizardState().impactScope)?.label}
                  </div>
                </Column>
              </div>
            </Column>
          </Show>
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
                {...activeTouchStyles('transparent', `${theme().colors.primary}10`)}
                style={{ ...wizardStyles.buttonSecondary(theme(), isMobile()), flex: 1 }}
              >
                <ArrowLeft size={18} />
                {currentStep() === 1 ? 'Back to Options' : 'Back'}
              </button>
              <button
                onClick={handleNext}
                disabled={!canProceed()}
                {...activeTouchStyles(theme().colors.primary, theme().colors.secondary)}
                style={{
                  ...wizardStyles.buttonPrimary(theme(), isMobile()),
                  flex: 2,
                  opacity: canProceed() ? 1 : 0.5,
                  cursor: canProceed() ? 'pointer' : 'not-allowed',
                }}
              >
                <Show
                  when={currentStep() === TOTAL_STEPS}
                  fallback={
                    <>
                      Continue
                      <ArrowRight size={18} />
                    </>
                  }
                >
                  <>
                    <MagicWand size={18} weight="fill" />
                    Generate Bullets
                  </>
                </Show>
              </button>
            </div>
          </Show>
        </Column>
      </Modal>
    </>
  );
};

export default ExperienceBulletWizard;
