/**
 * SkillsWizard - AI-powered skill organization and categorization wizard
 *
 * Helps users organize, categorize, and prioritize their skills for maximum
 * resume impact. Uses AI to suggest categorization and prioritize based on
 * job market trends.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, createEffect, createMemo } from 'solid-js';
import { Modal, ThemeType } from './Modal';
import { Grid, Col, Column, Row } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { logger } from '@shared/auth'
import {
  Wrench,
  Brain,
  Wrench as Toolbox,
  ChartPie,
  Sparkle,
  PencilSimple,
  ListBullets,
  Funnel,
  Star,
  X,
  Check,
  ArrowRight,
  ArrowLeft,
  Plus,
} from 'phosphor-solid';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface SkillsWizardProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: () => ThemeType;
  currentSkills: string[];
  experienceTitles?: string[];
  onSave: (skills: CategorizedSkills) => void;
  onManualEdit?: () => void;
}

export interface CategorizedSkills {
  technical: string[];
  soft: string[];
  tools: string[];
  domain: string[];
  priority: string[];
}

interface WizardState {
  selectedMode: 'ai' | 'manual' | null;
  rawSkills: string;
  targetRoles: string;
  skills: SkillWithProficiency[];
  categorized: CategorizedSkills;
  prioritySkills: string[];
}

interface SkillWithProficiency {
  name: string;
  proficiency: 'expert' | 'advanced' | 'intermediate' | 'beginner';
}

interface SkillCategory {
  id: keyof CategorizedSkills;
  label: string;
  icon: string;
  color: string;
  description: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const PROFICIENCY_OPTIONS = [
  { value: 'expert', label: 'Expert', description: 'Daily use, can teach others' },
  { value: 'advanced', label: 'Advanced', description: 'Regular use, comfortable' },
  { value: 'intermediate', label: 'Intermediate', description: 'Used occasionally' },
  { value: 'beginner', label: 'Beginner', description: 'Basic knowledge' },
] as const;

const SKILL_CATEGORIES: SkillCategory[] = [
  {
    id: 'technical',
    label: 'Technical Skills',
    icon: 'wrench',
    color: '#3B82F6',
    description: 'Languages, frameworks, concepts',
  },
  {
    id: 'soft',
    label: 'Soft Skills',
    icon: 'brain',
    color: '#8B5CF6',
    description: 'Leadership, communication, etc.',
  },
  {
    id: 'tools',
    label: 'Tools & Software',
    icon: 'toolbox',
    color: '#10B981',
    description: 'Figma, Jira, etc.',
  },
  {
    id: 'domain',
    label: 'Domain Knowledge',
    icon: 'chartPie',
    color: '#F59E0B',
    description: 'Industry-specific expertise',
  },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Parse a comma or newline separated skill string into an array
 */
function parseSkillsInput(input: string): string[] {
  return input
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Get color for proficiency level
 */
function getProficiencyColor(proficiency: string): string {
  switch (proficiency) {
    case 'expert':
      return '#10B981';
    case 'advanced':
      return '#3B82F6';
    case 'intermediate':
      return '#F59E0B';
    case 'beginner':
      return '#6B7280';
    default:
      return '#6B7280';
  }
}

/**
 * Get label for proficiency level
 */
function getProficiencyLabel(proficiency: string): string {
  return PROFICIENCY_OPTIONS.find((p) => p.value === proficiency)?.label || proficiency;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const SkillsWizard: Component<SkillsWizardProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();
  const mutationAccess = canUseMutation();

  // Step management
  const [currentStep, setCurrentStep] = createSignal(0);
  const [isGenerating, setIsGenerating] = createSignal(false);
  const [generationProgress, setGenerationProgress] = createSignal(0);
  const [generationMessages, setGenerationMessages] = createSignal<string[]>([]);
  const [showPaywall, setShowPaywall] = createSignal(false);
  const [newSkillInput, setNewSkillInput] = createSignal('');

  // Wizard state
  const [wizardState, setWizardState] = createSignal<WizardState>({
    selectedMode: null,
    rawSkills: '',
    targetRoles: '',
    skills: [],
    categorized: {
      technical: [],
      soft: [],
      tools: [],
      domain: [],
      priority: [],
    },
    prioritySkills: [],
  });

  // Track whether we've already initialized from props
  const [hasInitialized, setHasInitialized] = createSignal(false);

  // Reset state when modal opens
  createEffect(() => {
    // Explicitly track dependencies at top level for Solid reactivity
    const isOpen = props.isOpen;
    const currentSkills = props.currentSkills;
    const experienceTitles = props.experienceTitles;

    if (!isOpen) {
      // Modal closed - reset tracking state
      setHasInitialized(false);
      return;
    }

    // Modal is open - only initialize once per open
    if (!hasInitialized()) {
      setCurrentStep(0);
      const initialSkills = (currentSkills ?? []).map((name) => ({
        name,
        proficiency: 'advanced' as const,
      }));
      setWizardState({
        selectedMode: null,
        rawSkills: (currentSkills ?? []).join(', '),
        targetRoles: experienceTitles?.join(', ') ?? '',
        skills: initialSkills,
        categorized: {
          technical: [],
          soft: [],
          tools: [],
          domain: [],
          priority: [],
        },
        prioritySkills: [],
      });
      setGenerationProgress(0);
      setGenerationMessages([]);
      setIsGenerating(false);
      setShowPaywall(false);
      setNewSkillInput('');
      setHasInitialized(true);
    }
  });

  // Total steps (excluding welcome)
  const TOTAL_STEPS = 6;

  // Computed values
  const skillCount = createMemo(() => wizardState().skills.length);
  const priorityCount = createMemo(() => wizardState().prioritySkills.length);

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleModeSelect = (mode: 'ai' | 'manual') => {
    if (mode === 'manual') {
      props.onManualEdit?.();
      return;
    }

    // Check AI access
    if (!mutationAccess.allowed) {
      setShowPaywall(true);
      return;
    }

    setWizardState((prev) => ({ ...prev, selectedMode: mode }));
    setCurrentStep(1);
  };

  const handleImportFromResume = () => {
    const skills = props.currentSkills.map((name) => ({
      name,
      proficiency: 'advanced' as const,
    }));
    setWizardState((prev) => ({
      ...prev,
      rawSkills: props.currentSkills.join(', '),
      skills,
    }));
  };

  const handleRawSkillsChange = (value: string) => {
    const parsed = parseSkillsInput(value);
    const skills = parsed.map((name) => ({
      name,
      proficiency: 'advanced' as const,
    }));
    setWizardState((prev) => ({
      ...prev,
      rawSkills: value,
      skills: skills,
    }));
  };

  const handleSetProficiency = (
    skillName: string,
    proficiency: SkillWithProficiency['proficiency']
  ) => {
    setWizardState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.name === skillName ? { ...s, proficiency } : s)),
    }));
  };

  const handleTogglePriority = (skillName: string) => {
    setWizardState((prev) => {
      const current = prev.prioritySkills;
      const isPriority = current.includes(skillName);
      if (isPriority) {
        return { ...prev, prioritySkills: current.filter((s) => s !== skillName) };
      }
      if (current.length >= 10) {
        return prev; // Max 10 priority skills
      }
      return { ...prev, prioritySkills: [...current, skillName] };
    });
  };

  const handleRemoveSkill = (skillName: string) => {
    setWizardState((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.name !== skillName),
      prioritySkills: prev.prioritySkills.filter((s) => s !== skillName),
      categorized: {
        technical: prev.categorized.technical.filter((s) => s !== skillName),
        soft: prev.categorized.soft.filter((s) => s !== skillName),
        tools: prev.categorized.tools.filter((s) => s !== skillName),
        domain: prev.categorized.domain.filter((s) => s !== skillName),
        priority: prev.categorized.priority.filter((s) => s !== skillName),
      },
    }));
  };

  const handleAddNewSkill = () => {
    const name = newSkillInput().trim();
    if (!name) return;

    // Check for duplicates
    if (wizardState().skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      setNewSkillInput('');
      return;
    }

    setWizardState((prev) => ({
      ...prev,
      skills: [...prev.skills, { name, proficiency: 'intermediate' }],
    }));
    setNewSkillInput('');
  };

  const handleMoveSkill = (skillName: string, targetCategory: keyof CategorizedSkills) => {
    setWizardState((prev) => {
      // Remove from all categories
      const newCategorized = {
        technical: prev.categorized.technical.filter((s) => s !== skillName),
        soft: prev.categorized.soft.filter((s) => s !== skillName),
        tools: prev.categorized.tools.filter((s) => s !== skillName),
        domain: prev.categorized.domain.filter((s) => s !== skillName),
        priority: prev.categorized.priority.filter((s) => s !== skillName),
      };

      // Add to target category
      if (targetCategory !== 'priority') {
        newCategorized[targetCategory] = [...newCategorized[targetCategory], skillName];
      }

      return { ...prev, categorized: newCategorized };
    });
  };

  const canProceed = () => {
    const state = wizardState();
    switch (currentStep()) {
      case 1:
        return state.rawSkills.trim().length > 0;
      case 2:
        return state.targetRoles.trim().length > 0;
      case 3:
        return state.skills.length > 0;
      case 4:
        return (
          state.categorized.technical.length > 0 ||
          state.categorized.soft.length > 0 ||
          state.categorized.tools.length > 0 ||
          state.categorized.domain.length > 0
        );
      case 5:
        return state.prioritySkills.length > 0;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (currentStep() < TOTAL_STEPS) {
      setCurrentStep(currentStep() + 1);

      // Trigger AI generation when entering step 4
      if (currentStep() === 3) {
        handleGenerate();
      }
    } else {
      handleSave();
    }
  };

  const handleBack = () => {
    if (currentStep() > 1) {
      setCurrentStep(currentStep() - 1);
    } else {
      setWizardState((prev) => ({ ...prev, selectedMode: null }));
      setCurrentStep(0);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenerationProgress(0);
    setGenerationMessages(['Analyzing skills...']);

    // Simulate generation progress
    const messages = [
      `Analyzing ${skillCount()} skills...`,
      'Categorizing into Technical, Soft, Tools...',
      'Prioritizing based on market demand...',
      'Removing duplicates...',
      'Finalizing results...',
    ];

    let messageIndex = 0;
    const progressInterval = setInterval(() => {
      setGenerationProgress((prev) => {
        const newProgress = prev + Math.random() * 20;
        if (newProgress >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        // Update message based on progress
        const newIndex = Math.floor((newProgress / 100) * messages.length);
        if (newIndex > messageIndex && newIndex < messages.length) {
          messageIndex = newIndex;
          setGenerationMessages((prev) => [...prev, messages[newIndex]]);
        }
        return newProgress;
      });
    }, 300);

    try {
      // Call API to generate categorized skills
      const response = await fetch('/api/resume/categorize-skills', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('taco_session_token')}`,
        },
        body: JSON.stringify({
          skills: wizardState().skills.map((s) => s.name),
          targetRoles: wizardState().targetRoles,
          experienceTitles: props.experienceTitles,
        }),
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (!response.ok) {
        throw new Error('Failed to categorize skills');
      }

      const data = await response.json();

      setTimeout(() => {
        setWizardState((prev) => ({
          ...prev,
          categorized: {
            technical: data.technical || [],
            soft: data.soft || [],
            tools: data.tools || [],
            domain: data.domain || [],
            priority: data.priority || [],
          },
          prioritySkills: data.priority || [],
        }));
        setIsGenerating(false);
      }, 400);
    } catch (error) {
      logger.resume.error('Skills categorization failed', error);
      clearInterval(progressInterval);

      // Fallback to mock categorization
      setTimeout(() => {
        const skills = wizardState().skills.map((s) => s.name);
        const mockCategorized: CategorizedSkills = {
          technical: skills.filter((s) =>
            ['JavaScript', 'Python', 'React', 'TypeScript', 'Node', 'SQL', 'AWS', 'Docker'].some(
              (tech) => s.toLowerCase().includes(tech.toLowerCase())
            )
          ),
          soft: skills.filter((s) =>
            ['leadership', 'communication', 'management', 'collaboration', 'teamwork'].some(
              (soft) => s.toLowerCase().includes(soft.toLowerCase())
            )
          ),
          tools: skills.filter((s) =>
            ['Figma', 'Jira', 'Git', 'Slack', 'VS Code', 'Excel', 'Notion'].some((tool) =>
              s.toLowerCase().includes(tool.toLowerCase())
            )
          ),
          domain: skills.filter((s) =>
            ['healthcare', 'finance', 'marketing', 'sales', 'education'].some((domain) =>
              s.toLowerCase().includes(domain.toLowerCase())
            )
          ),
          priority: skills.slice(0, 10),
        };

        // Distribute remaining skills
        skills.forEach((skill) => {
          if (!Object.values(mockCategorized).flat().includes(skill)) {
            mockCategorized.technical.push(skill);
          }
        });

        setWizardState((prev) => ({
          ...prev,
          categorized: mockCategorized,
          prioritySkills: mockCategorized.priority,
        }));
        setIsGenerating(false);
      }, 400);
    }
  };

  const handleSave = () => {
    const state = wizardState();
    props.onSave({
      technical: state.categorized.technical,
      soft: state.categorized.soft,
      tools: state.categorized.tools,
      domain: state.categorized.domain,
      priority: state.prioritySkills,
    });
    props.onClose();
  };

  // ============================================================================
  // RENDER HELPERS
  // ============================================================================

  const getStepTitle = () => {
    switch (currentStep()) {
      case 0:
        return 'Skills Wizard';
      case 1:
        return 'Your Skills';
      case 2:
        return 'Target Roles';
      case 3:
        return 'Proficiency Levels';
      case 4:
        return isGenerating() ? 'Organizing Skills...' : 'Review & Organize';
      case 5:
        return 'Priority Stack';
      case 6:
        return 'Final Preview';
      default:
        return 'Skills Wizard';
    }
  };

  const getStepSubtitle = () => {
    switch (currentStep()) {
      case 0:
        return '';
      case 1:
        return 'List every skill, tool, and technology you know';
      case 2:
        return 'What types of roles are you targeting?';
      case 3:
        return 'Rate your proficiency for each skill';
      case 4:
        return isGenerating()
          ? 'Our AI is categorizing your skills'
          : 'Drag skills between categories or use the buttons';
      case 5:
        return 'Star your top 10 skills for the resume header';
      case 6:
        return 'Review your organized skills';
      default:
        return '';
    }
  };

  const renderIcon = (iconName: string, size: number, color?: string) => {
    const iconColor = color || theme().colors.text;
    switch (iconName) {
      case 'wrench':
        return <Wrench size={size} color={iconColor} />;
      case 'brain':
        return <Brain size={size} color={iconColor} />;
      case 'toolbox':
        return <Toolbox size={size} color={iconColor} />;
      case 'chartPie':
        return <ChartPie size={size} color={iconColor} />;
      default:
        return null;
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
          <ListBullets size={32} color="white" />
        </div>
        <p
          style={{
            color: theme().colors.textMuted,
            'font-size': isMobile() ? '14px' : '15px',
            'line-height': '1.6',
            'max-width': '400px',
            margin: '0 auto',
          }}
        >
          Organized skills catch recruiter attention and pass ATS filters. We'll help you categorize
          and prioritize your skills for maximum impact.
        </p>
      </div>

      {/* Example comparison */}
      <div
        style={{
          background: theme().colors.background,
          'border-radius': '12px',
          padding: '16px',
          border: `1px solid ${theme().colors.border}`,
        }}
      >
        <p
          style={{
            'font-size': '12px',
            color: theme().colors.textMuted,
            'font-weight': '600',
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
            margin: '0 0 12px',
          }}
        >
          Example
        </p>
        <Row gap="md" style={{ 'flex-wrap': 'wrap' }}>
          <div style={{ flex: 1, 'min-width': '200px' }}>
            <p style={{ margin: '0 0 8px', 'font-size': '12px', color: '#EF4444' }}>Disorganized</p>
            <p
              style={{
                margin: 0,
                'font-size': '13px',
                color: theme().colors.textMuted,
                'line-height': '1.5',
              }}
            >
              "JavaScript, leadership, Figma, Python, communication, AWS, teamwork, React..."
            </p>
          </div>
          <div style={{ flex: 1, 'min-width': '200px' }}>
            <p style={{ margin: '0 0 8px', 'font-size': '12px', color: '#10B981' }}>Organized</p>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
              <span style={{ 'font-size': '13px', color: theme().colors.text }}>
                <strong>Technical:</strong> JavaScript, Python, AWS, React
              </span>
              <span style={{ 'font-size': '13px', color: theme().colors.text }}>
                <strong>Soft:</strong> Leadership, Communication, Teamwork
              </span>
              <span style={{ 'font-size': '13px', color: theme().colors.text }}>
                <strong>Tools:</strong> Figma
              </span>
            </div>
          </div>
        </Row>
      </div>

      <Grid columns={1} columnsMd={2} gap="md">
        <Col>
          <button
            onClick={() => handleModeSelect('ai')}
            style={{
              width: '100%',
              padding: isMobile() ? '20px' : '24px',
              background: `${theme().colors.primary}15`,
              border: `2px solid ${theme().colors.primary}`,
              'border-radius': '12px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: '12px',
              'text-align': 'center',
              'min-height': mobileTokens.touchTargets.minimum,
            }}
            {...activeTouchStyles(`${theme().colors.primary}15`, `${theme().colors.primary}25`)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.background = `${theme().colors.primary}25`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.background = `${theme().colors.primary}15`;
            }}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                background: theme().colors.primary,
                'border-radius': '10px',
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
                  'font-weight': '600',
                  'font-size': '15px',
                  'margin-bottom': '4px',
                }}
              >
                AI Organize
              </div>
              <div style={{ color: theme().colors.textMuted, 'font-size': '13px' }}>
                Answer a few questions, get categorized skills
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
                'border-radius': '4px',
                'font-size': mobileTokens.fontSize.sm,
                'font-weight': '600',
                'margin-top': '4px',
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
            onClick={() => handleModeSelect('manual')}
            style={{
              width: '100%',
              padding: isMobile() ? '20px' : '24px',
              background: theme().colors.background,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '12px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: '12px',
              'text-align': 'center',
              'min-height': mobileTokens.touchTargets.minimum,
            }}
            {...activeTouchStyles(theme().colors.background, theme().colors.surface)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = theme().colors.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.borderColor = theme().colors.border;
            }}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                background: theme().colors.surface,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '10px',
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
                  'font-weight': '600',
                  'font-size': '15px',
                  'margin-bottom': '4px',
                }}
              >
                Manual
              </div>
              <div style={{ color: theme().colors.textMuted, 'font-size': '13px' }}>
                Open the editor and organize yourself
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
                'border-radius': '4px',
                'font-size': mobileTokens.fontSize.sm,
                'font-weight': '500',
                'margin-top': '4px',
              }}
            >
              Free
            </div>
          </button>
        </Col>
      </Grid>
    </Column>
  );

  const renderRawSkillsStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>Brain Dump *</label>
        <textarea
          value={wizardState().rawSkills}
          onInput={(e) => handleRawSkillsChange(e.currentTarget.value)}
          placeholder="JavaScript, leadership, Figma, project management, Python, AWS, communication, React, data analysis..."
          rows={6}
          style={wizardStyles.textarea(theme(), isMobile(), 120)}
        />
        <p style={wizardStyles.helper(theme())}>
          Don't filter yourself - list everything! Separate with commas or new lines.
        </p>
      </div>

      <Show when={props.currentSkills.length > 0}>
        <button
          onClick={handleImportFromResume}
          style={{
            ...wizardStyles.buttonSecondary(theme(), isMobile()),
            'align-self': 'flex-start',
          }}
          {...activeTouchStyles('transparent', theme().colors.surface)}
        >
          <ArrowLeft size={16} />
          Import from Resume ({props.currentSkills.length} skills)
        </button>
      </Show>

      <Show when={skillCount() > 0}>
        <div
          style={{
            padding: '12px',
            background: `${theme().colors.primary}10`,
            'border-radius': '8px',
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <Funnel size={16} color={theme().colors.primary} />
          <span style={{ 'font-size': '13px', color: theme().colors.text }}>
            {skillCount()} skills detected
          </span>
        </div>
      </Show>
    </Column>
  );

  const renderTargetRolesStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>Target Roles *</label>
        <input
          type="text"
          value={wizardState().targetRoles}
          onInput={(e) =>
            setWizardState((prev) => ({ ...prev, targetRoles: e.currentTarget.value }))
          }
          placeholder="e.g., Senior Frontend Engineer, Engineering Manager"
          style={wizardStyles.input(theme(), isMobile())}
        />
        <p style={wizardStyles.helper(theme())}>
          This helps our AI prioritize skills that matter most for your target roles.
        </p>
      </div>

      <Show when={props.experienceTitles && props.experienceTitles.length > 0}>
        <div>
          <label style={wizardStyles.label(theme())}>From Your Experience</label>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
            <For each={props.experienceTitles}>
              {(title) => (
                <button
                  onClick={() =>
                    setWizardState((prev) => ({
                      ...prev,
                      targetRoles: prev.targetRoles ? `${prev.targetRoles}, ${title}` : title,
                    }))
                  }
                  style={{
                    padding: '8px 12px',
                    background: theme().colors.background,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '6px',
                    color: theme().colors.textMuted,
                    'font-size': mobileTokens.fontSize.sm,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    'min-height': mobileTokens.touchTargets.minimum,
                  }}
                  {...activeTouchStyles(theme().colors.background, theme().colors.surface)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = theme().colors.primary;
                    e.currentTarget.style.color = theme().colors.text;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = theme().colors.border;
                    e.currentTarget.style.color = theme().colors.textMuted;
                  }}
                >
                  + {title}
                </button>
              )}
            </For>
          </div>
        </div>
      </Show>
    </Column>
  );

  const renderProficiencyStep = () => (
    <Column gap="md">
      <p style={{ margin: '0 0 8px', 'font-size': '14px', color: theme().colors.text }}>
        Set your proficiency level for each skill. This helps prioritize which skills appear first.
      </p>

      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
        <For each={wizardState().skills}>
          {(skill) => (
            <div
              style={{
                padding: '12px',
                background: theme().colors.background,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '10px',
                display: 'flex',
                'flex-direction': isMobile() ? 'column' : 'row',
                'align-items': isMobile() ? 'stretch' : 'center',
                gap: '12px',
              }}
            >
              <span
                style={{
                  'font-weight': '500',
                  color: theme().colors.text,
                  'min-width': isMobile() ? 'auto' : '150px',
                }}
              >
                {skill.name}
              </span>

              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  flex: 1,
                  'flex-wrap': 'wrap',
                }}
              >
                <For each={PROFICIENCY_OPTIONS}>
                  {(option) => {
                    const baseBg =
                      skill.proficiency === option.value
                        ? getProficiencyColor(option.value)
                        : theme().colors.surface;
                    const activeBg =
                      skill.proficiency === option.value
                        ? `${getProficiencyColor(option.value)}cc`
                        : `${theme().colors.surface}cc`;
                    return (
                      <button
                        onClick={() => handleSetProficiency(skill.name, option.value)}
                        style={{
                          padding: '6px 10px',
                          background: baseBg,
                          border: 'none',
                          'border-radius': '6px',
                          color:
                            skill.proficiency === option.value ? 'white' : theme().colors.textMuted,
                          'font-size': mobileTokens.fontSize.sm,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          flex: 1,
                          'min-width': isMobile() ? '70px' : 'auto',
                          'min-height': mobileTokens.touchTargets.minimum,
                        }}
                        {...activeTouchStyles(baseBg, activeBg)}
                        title={option.description}
                      >
                        {option.label}
                      </button>
                    );
                  }}
                </For>
              </div>
            </div>
          )}
        </For>
      </div>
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
            animation: 'skills-spin 1s linear infinite',
          }}
        />
        <style>{`
          @keyframes skills-spin {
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
            'font-size': '18px',
            'font-weight': '600',
          }}
        >
          Organizing your skills...
        </h3>
        <p style={{ margin: 0, color: theme().colors.textMuted, 'font-size': '14px' }}>
          Our AI is analyzing and categorizing your skills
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
            'font-size': '12px',
            color: theme().colors.textMuted,
            'margin-top': '8px',
          }}
        >
          <span>Processing</span>
          <span>{Math.round(generationProgress())}%</span>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: '8px',
          'text-align': 'left',
          'max-width': '300px',
        }}
      >
        <For each={generationMessages()}>
          {(message, index) => (
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'font-size': '13px',
                color: theme().colors.textMuted,
              }}
            >
              <Check
                size={14}
                color="#10B981"
                style={{ opacity: index() === generationMessages().length - 1 ? 0.5 : 1 }}
              />
              <span>{message}</span>
            </div>
          )}
        </For>
      </div>
    </Column>
  );

  const renderReviewStep = () => {
    if (isGenerating()) {
      return renderGeneratingStep();
    }

    const state = wizardState();

    return (
      <Column gap="md">
        <p style={{ margin: '0 0 8px', 'font-size': '14px', color: theme().colors.textMuted }}>
          Move skills between categories. These will be used to build your resume skills section.
        </p>

        {/* Add new skill */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            'margin-bottom': '8px',
          }}
        >
          <input
            type="text"
            value={newSkillInput()}
            onInput={(e) => setNewSkillInput(e.currentTarget.value)}
            placeholder="Add a new skill..."
            style={{ ...wizardStyles.input(theme(), isMobile()), flex: 1 }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleAddNewSkill();
              }
            }}
          />
          <button
            onClick={handleAddNewSkill}
            disabled={!newSkillInput().trim()}
            style={{
              ...wizardStyles.buttonPrimary(theme(), isMobile()),
              opacity: newSkillInput().trim() ? 1 : 0.5,
              cursor: newSkillInput().trim() ? 'pointer' : 'not-allowed',
            }}
            {...(newSkillInput().trim()
              ? activeTouchStyles(theme().colors.primary, `${theme().colors.primary}dd`)
              : {})}
          >
            <Plus size={18} />
          </button>
        </div>

        {/* Category grids */}
        <Grid columns={1} columnsMd={2} gap="md">
          <For each={SKILL_CATEGORIES}>
            {(category) => (
              <Col>
                <div
                  style={{
                    ...wizardStyles.sectionCard(theme(), isMobile()),
                    'min-height': '200px',
                  }}
                >
                  {/* Category header */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '12px',
                      padding: '8px',
                      background: `${category.color}15`,
                      'border-radius': '8px',
                    }}
                  >
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        background: category.color,
                        'border-radius': '8px',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                      }}
                    >
                      {renderIcon(category.icon, 18, 'white')}
                    </div>
                    <div>
                      <div
                        style={{
                          'font-weight': '600',
                          'font-size': '14px',
                          color: theme().colors.text,
                        }}
                      >
                        {category.label}
                      </div>
                      <div
                        style={{
                          'font-size': mobileTokens.fontSize.sm,
                          color: theme().colors.textMuted,
                        }}
                      >
                        {category.description}
                      </div>
                    </div>
                  </div>

                  {/* Skills in this category */}
                  <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
                    <For each={state.categorized[category.id]}>
                      {(skillName) => (
                        <div
                          style={{
                            padding: '6px 10px',
                            background: theme().colors.surface,
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '16px',
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                          }}
                        >
                          <span style={{ 'font-size': '12px', color: theme().colors.text }}>
                            {skillName}
                          </span>
                          <button
                            onClick={() => handleRemoveSkill(skillName)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              'min-height': mobileTokens.touchTargets.minimum,
                              'min-width': mobileTokens.touchTargets.minimum,
                              color: theme().colors.textMuted,
                            }}
                            {...activeTouchStyles('transparent', `${theme().colors.textMuted}20`)}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      )}
                    </For>
                  </div>

                  {/* Move buttons */}
                  <Show when={category.id !== 'technical'}>
                    <button
                      onClick={() => {
                        // Show dropdown or move to this category
                        const uncategorized = state.skills
                          .map((s) => s.name)
                          .filter(
                            (name) => !Object.values(state.categorized).flat().includes(name)
                          );
                        if (uncategorized.length > 0) {
                          handleMoveSkill(uncategorized[0], category.id);
                        }
                      }}
                      style={{
                        margin: '12px 0 0',
                        ...wizardStyles.buttonGhost(theme(), isMobile()),
                        width: '100%',
                        border: `1px dashed ${theme().colors.border}`,
                      }}
                      {...activeTouchStyles('transparent', `${theme().colors.primary}15`)}
                    >
                      <Plus size={14} />
                      Add skills
                    </button>
                  </Show>
                </div>
              </Col>
            )}
          </For>
        </Grid>

        {/* Uncategorized skills */}
        <Show
          when={state.skills.some((s) => !Object.values(state.categorized).flat().includes(s.name))}
        >
          <div
            style={{
              padding: isMobile() ? mobileTokens.spacing.md : '12px',
              background: theme().colors.background,
              border: `1px dashed ${theme().colors.border}`,
              'border-radius': '10px',
            }}
          >
            <div
              style={{
                'font-size': mobileTokens.fontSize.base,
                'font-weight': mobileTokens.fontWeight.semibold,
                color: theme().colors.textMuted,
                'margin-bottom': '8px',
              }}
            >
              Uncategorized - assign to a category
            </div>
            <div
              style={{ display: 'flex', 'flex-direction': 'column', gap: mobileTokens.spacing.sm }}
            >
              <For
                each={state.skills.filter(
                  (s) => !Object.values(state.categorized).flat().includes(s.name)
                )}
              >
                {(skill) => (
                  <Show
                    when={isMobile()}
                    fallback={
                      <div
                        style={{
                          padding: '6px 10px',
                          background: theme().colors.background,
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '16px',
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '4px',
                        }}
                      >
                        <span
                          style={{
                            'font-size': mobileTokens.fontSize.sm,
                            color: theme().colors.text,
                          }}
                        >
                          {skill.name}
                        </span>
                        <Row gap="xs">
                          <For each={SKILL_CATEGORIES}>
                            {(cat) => {
                              const bg = `${cat.color}20`;
                              const activeBg = `${cat.color}35`;
                              return (
                                <button
                                  onClick={() => handleMoveSkill(skill.name, cat.id)}
                                  style={{
                                    padding: '10px 14px',
                                    background: bg,
                                    border: 'none',
                                    'border-radius': '4px',
                                    color: cat.color,
                                    'font-size': mobileTokens.fontSize.sm,
                                    cursor: 'pointer',
                                    'min-height': mobileTokens.touchTargets.minimum,
                                  }}
                                  {...activeTouchStyles(bg, activeBg)}
                                  title={`Move to ${cat.label}`}
                                >
                                  {cat.label.split(' ')[0]}
                                </button>
                              );
                            }}
                          </For>
                        </Row>
                      </div>
                    }
                  >
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: mobileTokens.spacing.sm,
                        padding: mobileTokens.spacing.sm,
                        background: theme().colors.background,
                        border: `1px solid ${theme().colors.border}`,
                        'border-radius': mobileTokens.radii.md,
                      }}
                    >
                      <span
                        style={{
                          flex: 1,
                          'font-size': mobileTokens.fontSize.base,
                          color: theme().colors.text,
                        }}
                      >
                        {skill.name}
                      </span>
                      <select
                        onChange={(e) =>
                          handleMoveSkill(
                            skill.name,
                            e.currentTarget.value as keyof CategorizedSkills
                          )
                        }
                        style={{
                          ...wizardStyles.input(theme(), isMobile()),
                          width: 'auto',
                          'min-width': '140px',
                        }}
                      >
                        <option value="" disabled selected>
                          Move to...
                        </option>
                        <For each={SKILL_CATEGORIES}>
                          {(cat) => <option value={cat.id}>{cat.label}</option>}
                        </For>
                      </select>
                    </div>
                  </Show>
                )}
              </For>
            </div>
          </div>
        </Show>
      </Column>
    );
  };

  const renderPriorityStep = () => (
    <Column gap="md">
      <div>
        <label style={wizardStyles.label(theme())}>Top Skills ({priorityCount()}/10)</label>
        <p style={{ ...wizardStyles.helper(theme()), 'margin-top': 0 }}>
          These will appear in your resume header. Star your most impressive and relevant skills.
        </p>
      </div>

      {/* Priority skills */}
      <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
        <For each={wizardState().skills}>
          {(skill) => {
            const isPriority = () => wizardState().prioritySkills.includes(skill.name);
            const canAdd = () => priorityCount() < 10 || isPriority();
            const chipBg = () =>
              isPriority() ? `${theme().colors.primary}20` : theme().colors.background;
            const chipActiveBg = () =>
              isPriority() ? `${theme().colors.primary}35` : theme().colors.surface;

            return (
              <button
                onClick={() => handleTogglePriority(skill.name)}
                disabled={!canAdd()}
                style={{
                  ...wizardStyles.chip(theme(), isPriority()),
                  'min-height': '40px',
                  opacity: canAdd() ? 1 : 0.5,
                  cursor: canAdd() ? 'pointer' : 'not-allowed',
                }}
                {...(canAdd() ? activeTouchStyles(chipBg(), chipActiveBg()) : {})}
              >
                <Star
                  size={14}
                  weight={isPriority() ? 'fill' : 'regular'}
                  color={isPriority() ? theme().colors.primary : theme().colors.textMuted}
                />
                <span>{skill.name}</span>
                <span
                  style={{
                    'font-size': mobileTokens.fontSize.sm,
                    color: theme().colors.textMuted,
                    'margin-left': '4px',
                  }}
                >
                  ({getProficiencyLabel(skill.proficiency)})
                </span>
              </button>
            );
          }}
        </For>
      </div>

      {/* Priority preview */}
      <Show when={priorityCount() > 0}>
        <div
          style={{
            margin: '16px 0',
            padding: '16px',
            background: `${theme().colors.primary}08`,
            border: `1px solid ${theme().colors.primary}30`,
            'border-radius': '10px',
          }}
        >
          <div
            style={{
              'font-size': '12px',
              'font-weight': '600',
              color: theme().colors.primary,
              'text-transform': 'uppercase',
              'letter-spacing': '0.05em',
              'margin-bottom': '8px',
            }}
          >
            Preview - Resume Skills Section
          </div>
          <p style={{ margin: 0, 'font-size': '14px', color: theme().colors.text }}>
            <strong>Skills:</strong> {wizardState().prioritySkills.join(', ')}
          </p>
        </div>
      </Show>
    </Column>
  );

  const renderFinalStep = () => (
    <Column gap="lg">
      <div
        style={{
          padding: '20px',
          background: theme().colors.background,
          border: `1px solid ${theme().colors.border}`,
          'border-radius': '12px',
        }}
      >
        <div
          style={{
            'font-size': '14px',
            'font-weight': '600',
            color: theme().colors.text,
            'margin-bottom': '16px',
          }}
        >
          Final Organization
        </div>

        {/* Summary by category */}
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
          <For each={SKILL_CATEGORIES}>
            {(category) => (
              <div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '8px',
                  }}
                >
                  <div
                    style={{
                      width: '24px',
                      height: '24px',
                      background: category.color,
                      'border-radius': '6px',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                    }}
                  >
                    {renderIcon(category.icon, 14, 'white')}
                  </div>
                  <span
                    style={{
                      'font-weight': '500',
                      'font-size': '13px',
                      color: theme().colors.text,
                    }}
                  >
                    {category.label}
                  </span>
                  <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                    ({wizardState().categorized[category.id].length} skills)
                  </span>
                </div>
                <p style={{ margin: 0, 'font-size': '13px', color: theme().colors.textMuted }}>
                  {wizardState().categorized[category.id].join(', ') ||
                    'No skills in this category'}
                </p>
              </div>
            )}
          </For>
        </div>

        {/* Priority skills */}
        <div
          style={{
            'margin-top': '20px',
            'padding-top': '16px',
            'border-top': `1px solid ${theme().colors.border}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'margin-bottom': '8px',
            }}
          >
            <Star size={18} color={theme().colors.primary} weight="fill" />
            <span
              style={{
                'font-weight': '600',
                'font-size': '13px',
                color: theme().colors.text,
              }}
            >
              Priority Skills (Resume Header)
            </span>
            <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
              ({priorityCount()} skills)
            </span>
          </div>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
            <For each={wizardState().prioritySkills}>
              {(skill) => (
                <span
                  style={{
                    padding: '6px 12px',
                    background: `${theme().colors.primary}20`,
                    border: `1px solid ${theme().colors.primary}`,
                    'border-radius': '16px',
                    'font-size': '13px',
                    color: theme().colors.primary,
                  }}
                >
                  {skill}
                </span>
              )}
            </For>
          </div>
        </div>
      </div>

      <div
        style={{
          padding: '12px 16px',
          background: '#10B98110',
          border: '1px solid #10B98130',
          'border-radius': '8px',
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
        }}
      >
        <Check size={18} color="#10B981" />
        <span style={{ 'font-size': '13px', color: theme().colors.text }}>
          Ready to save to your resume
        </span>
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
        maxWidth="720px"
      >
        <Column gap="md">
          {/* Progress Bar - shown during wizard steps only */}
          <Show when={currentStep() > 0 && currentStep() <= TOTAL_STEPS && !isGenerating()}>
            <div style={wizardStyles.progressBar(theme())}>
              <div
                style={{
                  ...wizardStyles.progressFill(((currentStep() / TOTAL_STEPS) * 100) / 100),
                  background: `linear-gradient(90deg, ${theme().colors.primary}, ${theme().colors.secondary})`,
                }}
              />
            </div>
          </Show>

          {/* Step Subtitle */}
          <Show when={getStepSubtitle() && !isGenerating()}>
            <p
              style={{
                margin: '0 0 8px',
                color: theme().colors.textMuted,
                'font-size': '14px',
              }}
            >
              {getStepSubtitle()}
            </p>
          </Show>

          {/* Step Content */}
          <Show when={currentStep() === 0}>{renderWelcomeStep()}</Show>
          <Show when={currentStep() === 1}>{renderRawSkillsStep()}</Show>
          <Show when={currentStep() === 2}>{renderTargetRolesStep()}</Show>
          <Show when={currentStep() === 3}>{renderProficiencyStep()}</Show>
          <Show when={currentStep() === 4}>{renderReviewStep()}</Show>
          <Show when={currentStep() === 5}>{renderPriorityStep()}</Show>
          <Show when={currentStep() === 6}>{renderFinalStep()}</Show>

          {/* Navigation Buttons - shown during wizard steps only */}
          <Show when={currentStep() > 0 && currentStep() <= TOTAL_STEPS && !isGenerating()}>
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
                {...(canProceed()
                  ? activeTouchStyles(theme().colors.primary, `${theme().colors.primary}dd`)
                  : {})}
              >
                {currentStep() === TOTAL_STEPS ? 'Save to Resume' : 'Continue'}
                <Show when={currentStep() !== TOTAL_STEPS}>
                  <ArrowRight size={18} />
                </Show>
                <Show when={currentStep() === TOTAL_STEPS}>
                  <Check size={18} />
                </Show>
              </button>
            </div>
          </Show>
        </Column>
      </Modal>
    </>
  );
};

export default SkillsWizard;
