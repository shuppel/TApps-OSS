/**
 * ResumeBuilderHub - Central dashboard for resume building
 *
 * The "mission control" for resume building. Shows all resume sections,
 * their completion status, and recommendations for which wizards to run next.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  createMemo,
  Show,
  For,
  JSX,
  createEffect,
  onCleanup,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  Article,
  Briefcase,
  Wrench,
  GraduationCap,
  Folder,
  Trophy,
  Sparkle,
  Star,
  ArrowRight,
  Lightning,
  CheckCircle,
  WarningCircle,
  Circle,
  Lightbulb,
  CaretRight,
  CaretLeft,
} from 'phosphor-solid';
import { ThemeType } from './Modal';
import { Grid, Col, Column, Row, Container } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import type { MasterResume } from '../../../../schemas/tenure/prepare.schema';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface ResumeBuilderHubProps {
  currentTheme: () => ThemeType;
  masterResume: MasterResume | null;

  // Callbacks to launch specific wizards
  onLaunchSummaryWizard: () => void;
  onLaunchExperienceWizard: (experienceId: string) => void;
  onLaunchSkillsWizard: () => void;
  onLaunchAchievementsWizard: () => void;
  onLaunchEducationWizard?: () => void;
  onLaunchProjectsWizard?: () => void;

  // Manual editing and export
  onEditSection?: (sectionId: string) => void;
  onExport?: () => void;
}

export interface SectionStatus {
  id: string;
  name: string;
  // Phosphor icons have a specific signature that accepts props and ref
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: (props: any, ref: any) => JSX.Element;
  status: 'empty' | 'incomplete' | 'complete' | 'optimized';
  score: number; // 0-100
  lastUpdated?: Date;
  recommendations: string[];
  premiumFeature: boolean;
  actionLabel: string;
}

// ============================================================================
// SCORING ALGORITHMS
// ============================================================================

function hasMetrics(text: string): boolean {
  if (!text) return false;
  const metricPattern =
    /\d+%|\$[\d,]+|\d+\s*(million|billion|k|thousand|years?|months?|weeks?|days?)/i;
  return metricPattern.test(text);
}

function hasStrongOpening(text: string): boolean {
  if (!text) return false;
  const strongVerbs = [
    'led',
    'spearheaded',
    'architected',
    'designed',
    'developed',
    'implemented',
    'optimized',
    'transformed',
    'pioneered',
    'revolutionized',
    'established',
    'delivered',
    'achieved',
    'drove',
    'managed',
    'created',
    'built',
  ];
  const firstWord = text.trim().split(' ')[0]?.toLowerCase();
  return strongVerbs.some((verb) => firstWord?.includes(verb));
}

function hasWeakVerbs(text: string): boolean {
  if (!text) return false;
  const weakVerbs = ['worked on', 'helped', 'assisted', 'participated', 'was responsible for'];
  return weakVerbs.some((verb) => text.toLowerCase().includes(verb));
}

function calculateSummaryScore(summary?: string): number {
  if (!summary || summary.trim().length === 0) return 0;
  let score = 50;
  const length = summary.length;
  if (length > 100) score += 10;
  if (length > 200) score += 10;
  if (length > 300) score += 5;
  if (hasMetrics(summary)) score += 15;
  if (hasStrongOpening(summary)) score += 10;
  return Math.min(100, score);
}

function calculateExperienceScore(
  experiences?: { bulletPoints?: string[]; rawBullets?: string[] }[]
): number {
  if (!experiences || experiences.length === 0) return 0;
  let score = 40;
  let totalBullets = 0;
  let bulletsWithMetrics = 0;
  let weakVerbCount = 0;
  experiences.forEach((exp) => {
    const bullets = exp.bulletPoints?.length ? exp.bulletPoints : exp.rawBullets || [];
    totalBullets += bullets.length;
    bullets.forEach((bullet) => {
      if (hasMetrics(bullet)) bulletsWithMetrics++;
      if (hasWeakVerbs(bullet)) weakVerbCount++;
    });
    if (bullets.length >= 3) score += 5;
    if (bullets.length >= 4) score += 3;
  });
  const metricRatio = totalBullets > 0 ? bulletsWithMetrics / totalBullets : 0;
  score += Math.round(metricRatio * 20);
  score -= weakVerbCount * 3;
  return Math.min(100, Math.max(0, score));
}

function calculateSkillsScore(skills?: string[]): number {
  if (!skills || skills.length === 0) return 0;
  let score = 50;
  const count = skills.length;
  if (count >= 5) score += 10;
  if (count >= 10) score += 10;
  if (count >= 15) score += 5;
  return Math.min(100, score);
}

function calculateEducationScore(education?: { degree?: string; institution?: string }[]): number {
  if (!education || education.length === 0) return 0;
  let score = 70;
  if (education.length > 1) score += 10;
  education.forEach((edu) => {
    if (edu.degree && edu.institution) score += 5;
  });
  return Math.min(100, score);
}

function calculateProjectsScore(projects?: { name?: string; description?: string }[]): number {
  if (!projects || projects.length === 0) return 0;
  let score = 60;
  score += Math.min(projects.length * 5, 20);
  projects.forEach((project) => {
    if (project.description && hasMetrics(project.description)) {
      score += 5;
    }
  });
  return Math.min(100, score);
}

function calculateCertificationsScore(certifications?: { name: string }[]): number {
  if (!certifications || certifications.length === 0) return 0;
  let score = 50;
  score += Math.min(certifications.length * 10, 30);
  return Math.min(100, score);
}

function calculateAchievementsScore(achievements?: string[]): number {
  if (!achievements || achievements.length === 0) return 0;
  let score = 50;
  score += Math.min(achievements.length * 10, 30);
  let quantified = 0;
  achievements.forEach((achievement) => {
    if (hasMetrics(achievement)) quantified++;
  });
  score += quantified * 10;
  return Math.min(100, score);
}

// ============================================================================
// TIPS CAROUSEL DATA
// ============================================================================

const PRO_TIPS = [
  { id: 1, text: 'Resumes with metrics get 40% more interviews', category: 'Impact' },
  { id: 2, text: 'Recruiters spend 6 seconds scanning your resume', category: 'Speed' },
  { id: 3, text: 'Action verbs increase response rates by 140%', category: 'Language' },
  {
    id: 4,
    text: 'Customizing your summary for each role increases callbacks',
    category: 'Tailoring',
  },
  { id: 5, text: 'Projects can demonstrate skills beyond work experience', category: 'Experience' },
  { id: 6, text: 'Keep your resume to 1-2 pages maximum', category: 'Length' },
  { id: 7, text: 'Use numbers to quantify achievements whenever possible', category: 'Metrics' },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const ResumeBuilderHub: Component<ResumeBuilderHubProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();
  const mutationAccess = canUseMutation();

  const [showPaywall, setShowPaywall] = createSignal(false);
  const [currentTipIndex, setCurrentTipIndex] = createSignal(0);
  const [isPaused, setIsPaused] = createSignal(false);

  // Carousel auto-advance
  createEffect(() => {
    const interval = setInterval(() => {
      if (!isPaused()) {
        setCurrentTipIndex((prev) => (prev + 1) % PRO_TIPS.length);
      }
    }, 6000);
    return () => clearInterval(interval);
  });

  const nextTip = () => setCurrentTipIndex((prev) => (prev + 1) % PRO_TIPS.length);
  const prevTip = () =>
    setCurrentTipIndex((prev) => (prev - 1 + PRO_TIPS.length) % PRO_TIPS.length);
  const currentTip = () => PRO_TIPS[currentTipIndex()];

  const sectionStatuses = createMemo(() => {
    const master = props.masterResume;
    const parsed = master?.parsedSections;

    const summaryScore = calculateSummaryScore(parsed?.summary);
    const experienceScore = calculateExperienceScore(parsed?.experience);
    const skillsScore = calculateSkillsScore(parsed?.skills);
    const educationScore = calculateEducationScore(parsed?.education);
    const certificationsScore = calculateCertificationsScore(parsed?.certifications);
    const projectsScore = calculateProjectsScore(parsed?.projects);
    const achievementsScore = calculateAchievementsScore(parsed?.awards);

    const getStatus = (score: number, exists: boolean): SectionStatus['status'] => {
      if (!exists) return 'empty';
      if (score >= 90) return 'optimized';
      if (score >= 70) return 'complete';
      return 'incomplete';
    };

    const statuses: SectionStatus[] = [
      {
        id: 'summary',
        name: 'Summary',
        icon: Article,
        status: getStatus(summaryScore, !!parsed?.summary?.trim()),
        score: summaryScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          summaryScore === 0
            ? ['Write a 2-3 sentence professional summary']
            : summaryScore < 70
              ? ['Add metrics to strengthen impact', 'Keep between 100-300 characters']
              : summaryScore < 90
                ? ['Consider adding one more metric', 'Lead with a strong action verb']
                : [],
        premiumFeature: true,
        actionLabel: summaryScore === 0 ? 'Create' : summaryScore < 90 ? 'Enhance' : 'Edit',
      },
      {
        id: 'experience',
        name: 'Experience',
        icon: Briefcase,
        status: getStatus(experienceScore, !!parsed?.experience?.length),
        score: experienceScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          experienceScore === 0
            ? ['Add your work history with bullet points']
            : experienceScore < 60
              ? ['Add 3+ bullets per experience', 'Replace weak verbs with action words']
              : experienceScore < 85
                ? ['Add metrics to quantify impact', 'Replace passive voice with strong verbs']
                : [],
        premiumFeature: true,
        actionLabel: experienceScore === 0 ? 'Add' : experienceScore < 85 ? 'Enhance' : 'Edit',
      },
      {
        id: 'skills',
        name: 'Skills',
        icon: Wrench,
        status: getStatus(skillsScore, !!parsed?.skills?.length),
        score: skillsScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          skillsScore === 0
            ? ['List at least 5 relevant skills']
            : skillsScore < 70
              ? ['List at least 10 relevant skills', 'Prioritize technical skills']
              : skillsScore < 90
                ? ['Categorize skills by type', 'Remove outdated technologies']
                : [],
        premiumFeature: false,
        actionLabel: skillsScore === 0 ? 'Add' : skillsScore < 85 ? 'Organize' : 'Edit',
      },
      {
        id: 'education',
        name: 'Education',
        icon: GraduationCap,
        status: getStatus(educationScore, !!parsed?.education?.length),
        score: educationScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          educationScore === 0
            ? ['Add your degree and institution']
            : educationScore < 90
              ? ['Add relevant coursework', 'Include GPA if 3.5+']
              : [],
        premiumFeature: false,
        actionLabel: educationScore === 0 ? 'Add' : 'Edit',
      },
      {
        id: 'certifications',
        name: 'Certifications',
        icon: CheckCircle,
        status: getStatus(certificationsScore, !!parsed?.certifications?.length),
        score: certificationsScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          certificationsScore === 0
            ? ['Add relevant certifications']
            : ['Add certification dates', 'Include issuing organizations'],
        premiumFeature: false,
        actionLabel: certificationsScore === 0 ? 'Add' : 'Edit',
      },
      {
        id: 'projects',
        name: 'Projects',
        icon: Folder,
        status: getStatus(projectsScore, !!parsed?.projects?.length),
        score: projectsScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          projectsScore === 0
            ? ['Add projects to showcase skills']
            : projectsScore < 80
              ? ['Add metrics to descriptions', 'Include links to live projects']
              : [],
        premiumFeature: false,
        actionLabel: projectsScore === 0 ? 'Add' : 'Edit',
      },
      {
        id: 'achievements',
        name: 'Achievements',
        icon: Trophy,
        status: getStatus(achievementsScore, !!parsed?.awards?.length),
        score: achievementsScore,
        lastUpdated: master?.updatedAt,
        recommendations:
          achievementsScore === 0
            ? ['Add awards and recognition']
            : achievementsScore < 85
              ? ['Quantify impact with numbers', 'Add at least 3 achievements']
              : [],
        premiumFeature: true,
        actionLabel: achievementsScore === 0 ? 'Add' : achievementsScore < 85 ? 'Quantify' : 'Edit',
      },
    ];

    return statuses;
  });

  const overallScore = createMemo(() => {
    const sections = sectionStatuses();
    if (sections.length === 0) return 0;
    const totalScore = sections.reduce((sum, section) => sum + section.score, 0);
    return Math.round(totalScore / sections.length);
  });

  const lowestSection = createMemo(() => {
    const sections = sectionStatuses().filter((s) => s.status !== 'optimized');
    if (sections.length === 0) return null;
    return sections.reduce((lowest, current) => (current.score < lowest.score ? current : lowest));
  });

  const getStatusColor = (status: SectionStatus['status']): string => {
    switch (status) {
      case 'empty':
        return '#9CA3AF';
      case 'incomplete':
        return '#F59E0B';
      case 'complete':
        return '#3B82F6';
      case 'optimized':
        return '#10B981';
    }
  };

  const getStatusLabel = (status: SectionStatus['status']): string => {
    switch (status) {
      case 'empty':
        return 'Not started';
      case 'incomplete':
        return 'Needs work';
      case 'complete':
        return 'Good';
      case 'optimized':
        return 'Best-in-class';
    }
  };

  const handleCardClick = (section: SectionStatus) => {
    if (section.premiumFeature && !mutationAccess.allowed) {
      setShowPaywall(true);
      return;
    }
    switch (section.id) {
      case 'summary':
        props.onLaunchSummaryWizard();
        break;
      case 'experience': {
        const firstExp = props.masterResume?.parsedSections.experience?.[0];
        if (firstExp) {
          props.onLaunchExperienceWizard(firstExp.id || '0');
        }
        break;
      }
      case 'skills':
        props.onLaunchSkillsWizard();
        break;
      case 'achievements':
        props.onLaunchAchievementsWizard();
        break;
      case 'education':
        props.onLaunchEducationWizard?.();
        break;
      case 'projects':
        props.onLaunchProjectsWizard?.();
        break;
    }
  };

  // ============================================================================
  // SUB-COMPONENTS
  // ============================================================================

  const StatusIcon = (p: { status: SectionStatus['status'] }) => {
    const color = () => getStatusColor(p.status);
    return (
      <>
        <Show when={p.status === 'empty'}>
          <Circle size={14} color={color()} />
        </Show>
        <Show when={p.status === 'incomplete'}>
          <WarningCircle size={14} color={color()} weight="fill" />
        </Show>
        <Show when={p.status === 'complete'}>
          <CheckCircle size={14} color={color()} weight="fill" />
        </Show>
        <Show when={p.status === 'optimized'}>
          <Star size={14} color={color()} weight="fill" />
        </Show>
      </>
    );
  };

  const PremiumBadge = () => (
    <div
      style={{
        display: 'inline-flex',
        'align-items': 'center',
        gap: '6px',
        padding: '8px 14px',
        background: 'rgba(147, 51, 234, 0.12)',
        'border-radius': '8px',
        border: '1px solid rgba(147, 51, 234, 0.25)',
      }}
    >
      <Sparkle size={14} weight="fill" color="#C084FC" />
      <span
        style={{
          'font-size': '13px',
          'font-weight': 700,
          color: '#C084FC',
          'letter-spacing': '0.02em',
        }}
      >
        AI
      </span>
    </div>
  );

  /**
   * PORTALED HOVER TOOLTIP for insights - renders outside card to avoid clipping
   */
  const InsightsTooltip = (p: {
    recommendations: string[];
    color: string;
    themeFn: () => ThemeType;
  }) => {
    const [isOpen, setIsOpen] = createSignal(false);

    const [triggerRef, setTriggerRef] = createSignal<HTMLButtonElement | null>(null);
    const [tooltipPos, setTooltipPos] = createSignal({ top: 0, left: 0 });

    const updatePosition = () => {
      const trigger = triggerRef();
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      setTooltipPos({
        top: rect.bottom + window.scrollY + 12,
        left: rect.left + window.scrollX,
      });
    };

    // Update position when opening
    createEffect(() => {
      if (isOpen()) updatePosition();
    });

    // Close on escape
    createEffect(() => {
      if (!isOpen()) return;

      const handler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setIsOpen(false);
      };
      document.addEventListener('keydown', handler);
      onCleanup(() => document.removeEventListener('keydown', handler));
    });

    // Click outside to close
    createEffect(() => {
      if (!isOpen()) return;

      const handler = (e: MouseEvent) => {
        const trigger = triggerRef();

        if (trigger && !trigger.contains(e.target as Node)) {
          setIsOpen(false);
        }
      };
      document.addEventListener('click', handler);
      onCleanup(() => document.removeEventListener('click', handler));
    });

    return (
      <>
        <button
          ref={setTriggerRef}
          onMouseEnter={() => {
            updatePosition();
            setIsOpen(true);
          }}
          onMouseLeave={() => setIsOpen(false)}
          onClick={() => {
            updatePosition();
            setIsOpen(!isOpen());
          }}
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: '8px',
            padding: '8px 14px',
            background: `${p.color}10`,
            'border-radius': '8px',
            border: `1px solid ${p.color}25`,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          <Lightbulb size={16} weight="fill" color={p.color} />
          <span style={{ 'font-size': '14px', 'font-weight': 600, color: p.color }}>
            {p.recommendations.length} {p.recommendations.length === 1 ? 'insight' : 'insights'}
          </span>
          <CaretRight
            size={14}
            weight="bold"
            color={p.color}
            style={{
              transform: isOpen() ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease',
            }}
          />
        </button>

        <Show when={isOpen()}>
          <Portal mount={document.body}>
            <div
              style={{
                position: 'absolute',
                top: `${tooltipPos().top}px`,
                left: `${tooltipPos().left}px`,
                'z-index': 9999,
                'min-width': '280px',
                'max-width': '320px',
                background: p.themeFn().colors.surface,
                border: `1px solid ${p.themeFn().colors.border}`,
                'border-radius': '16px',
                padding: '20px',
                'box-shadow': '0 20px 48px rgba(0,0,0,0.6)',
              }}
            >
              {/* Arrow */}
              <div
                style={{
                  position: 'absolute',
                  top: '-6px',
                  left: '24px',
                  width: '12px',
                  height: '12px',
                  background: p.themeFn().colors.surface,
                  transform: 'rotate(45deg)',
                  'border-left': `1px solid ${p.themeFn().colors.border}`,
                  'border-top': `1px solid ${p.themeFn().colors.border}`,
                }}
              />
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: '14px',
                }}
              >
                <For each={p.recommendations}>
                  {(rec) => (
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'flex-start',
                        gap: '14px',
                      }}
                    >
                      <div
                        style={{
                          width: '10px',
                          height: '10px',
                          'border-radius': '50%',
                          background: p.color,
                          'margin-top': '7px',
                          'flex-shrink': 0,
                        }}
                      />
                      <span
                        style={{
                          'font-size': '15px',
                          'line-height': '1.6',
                          color: p.themeFn().colors.text,
                          flex: 1,
                        }}
                      >
                        {rec}
                      </span>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </Portal>
        </Show>
      </>
    );
  };

  /**
   * PRO TIPS CAROUSEL — eye-catching design, positioned between score and cards
   */
  const ProTipsCarousel = () => {
    return (
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        style={{
          width: '100%',
          background: `${theme().colors.primary}08`,
          border: `1px solid ${theme().colors.primary}25`,
          'border-radius': '16px',
          padding: '20px 24px',
          display: 'flex',
          'align-items': 'center',
          gap: '20px',
        }}
      >
        {/* Left: Icon + Label */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '10px',
            'flex-shrink': 0,
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              'border-radius': '10px',
              background: `${theme().colors.primary}15`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
          >
            <Lightbulb size={20} weight="fill" color={theme().colors.primary} />
          </div>
          <span
            style={{
              'font-size': '12px',
              'font-weight': 700,
              color: theme().colors.primary,
              'text-transform': 'uppercase',
              'letter-spacing': '0.08em',
            }}
          >
            Tip {currentTipIndex() + 1}/{PRO_TIPS.length}
          </span>
        </div>

        {/* Center: Content */}
        <div style={{ flex: 1 }}>
          <span style={{ 'font-size': '16px', 'font-weight': 500, color: theme().colors.text }}>
            {currentTip().text}
          </span>
        </div>

        {/* Right: Controls */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '10px',
            'flex-shrink': 0,
          }}
        >
          <button
            onClick={prevTip}
            aria-label="Previous tip"
            style={{
              width: '32px',
              height: '32px',
              'border-radius': '8px',
              border: `1px solid ${theme().colors.primary}30`,
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              transition: 'all 0.2s ease',
            }}
          >
            <CaretLeft size={16} color={theme().colors.primary} />
          </button>

          {/* Dots */}
          <div style={{ display: 'flex', gap: '6px' }}>
            <For each={PRO_TIPS}>
              {(_, index) => (
                <button
                  onClick={() => setCurrentTipIndex(index())}
                  aria-label={`Go to tip ${index() + 1}`}
                  style={{
                    width: index() === currentTipIndex() ? '20px' : '6px',
                    height: '6px',
                    'border-radius': '3px',
                    border: 'none',
                    padding: 0,
                    background:
                      index() === currentTipIndex()
                        ? theme().colors.primary
                        : theme().colors.border,
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                  }}
                />
              )}
            </For>
          </div>

          <button
            onClick={nextTip}
            aria-label="Next tip"
            style={{
              width: '32px',
              height: '32px',
              'border-radius': '8px',
              border: `1px solid ${theme().colors.primary}30`,
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              transition: 'all 0.2s ease',
            }}
          >
            <CaretRight size={16} color={theme().colors.primary} />
          </button>
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <>
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
      />

      <Container maxWidth="xl" safeArea>
        <Column gap={isMobile() ? '28px' : '40px'}>
          {/* Resume Score Dashboard */}
          <Show
            when={!isMobile()}
            fallback={
              <Column
                align="center"
                gap="28px"
                style={{
                  background: `linear-gradient(135deg, ${theme().colors.surface} 0%, ${theme().colors.background} 100%)`,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '24px',
                  padding: '28px',
                }}
              >
                {/* Circular Score */}
                <div
                  role="img"
                  aria-label={`Overall resume score: ${overallScore()} out of 100`}
                  style={{
                    width: '140px',
                    height: '140px',
                    'border-radius': '50%',
                    background: `conic-gradient(${theme().colors.primary} ${overallScore() * 3.6}deg, ${theme().colors.background} 0deg)`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    position: 'relative',
                    'flex-shrink': 0,
                    'box-shadow': `0 0 40px ${theme().colors.primary}25`,
                  }}
                >
                  <div
                    style={{
                      width: '116px',
                      height: '116px',
                      'border-radius': '50%',
                      background: theme().colors.surface,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'flex-direction': 'column',
                      'box-shadow': 'inset 0 0 20px rgba(0,0,0,0.2)',
                    }}
                  >
                    <span
                      style={{
                        'font-size': '44px',
                        'font-weight': 800,
                        color: theme().colors.primary,
                        'font-variant-numeric': 'tabular-nums',
                        'line-height': '1',
                      }}
                    >
                      {overallScore()}
                    </span>
                    <span
                      style={{
                        'font-size': '16px',
                        color: theme().colors.textMuted,
                        'font-variant-numeric': 'tabular-nums',
                      }}
                    >
                      /100
                    </span>
                  </div>
                </div>

                <span
                  style={{ 'font-size': '24px', 'font-weight': 700, color: theme().colors.text }}
                >
                  Overall Resume Score
                </span>

                {/* Progress bars */}
                <Column gap="18px" style={{ width: '100%' }}>
                  <For each={sectionStatuses()}>
                    {(section) => (
                      <Row align="center" gap="16px" style={{ height: '36px' }}>
                        <span
                          style={{
                            'font-size': '16px',
                            color: theme().colors.textMuted,
                            width: '110px',
                            'flex-shrink': 0,
                          }}
                        >
                          {section.name}
                        </span>
                        <div
                          role="progressbar"
                          aria-valuenow={section.score}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${section.name} score: ${section.score} percent`}
                          style={{
                            flex: 1,
                            height: '12px',
                            background: theme().colors.background,
                            'border-radius': '6px',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${section.score}%`,
                              background: getStatusColor(section.status),
                              transition: `width 0.5s ease`,
                              'border-radius': '6px',
                              'box-shadow': `0 0 12px ${getStatusColor(section.status)}50`,
                            }}
                          />
                        </div>
                        <span
                          style={{
                            'font-size': '18px',
                            'font-weight': 700,
                            color: theme().colors.text,
                            width: '44px',
                            'text-align': 'right',
                            'flex-shrink': 0,
                            'font-variant-numeric': 'tabular-nums',
                          }}
                        >
                          {section.score}
                        </span>
                      </Row>
                    )}
                  </For>
                </Column>

                {/* Priority CTA */}
                <Show when={lowestSection()}>
                  {(section) => (
                    <Column
                      gap="18px"
                      style={{
                        width: '100%',
                        padding: '24px',
                        background: `${getStatusColor(section().status)}10`,
                        'border-left': `4px solid ${getStatusColor(section().status)}`,
                        'border-radius': '16px',
                      }}
                    >
                      <Row align="start" gap="16px">
                        <Lightning
                          size={28}
                          weight="fill"
                          color={getStatusColor(section().status)}
                        />
                        <Column gap="6px" style={{ flex: 1 }}>
                          <span
                            style={{
                              'font-size': '19px',
                              'font-weight': 700,
                              color: theme().colors.text,
                            }}
                          >
                            Priority: {section().name}
                          </span>
                          <span style={{ 'font-size': '15px', color: theme().colors.textMuted }}>
                            Improving this section will boost your score most
                          </span>
                        </Column>
                      </Row>
                      <button
                        onClick={() => handleCardClick(section())}
                        style={{
                          width: '100%',
                          padding: '16px 24px',
                          background: getStatusColor(section().status),
                          border: 'none',
                          'border-radius': '12px',
                          color: 'white',
                          cursor: 'pointer',
                          'min-height': '52px',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: '10px',
                          'font-size': '16px',
                          'font-weight': 700,
                        }}
                      >
                        {section().actionLabel}
                        <ArrowRight size={20} weight="bold" color="white" />
                      </button>
                    </Column>
                  )}
                </Show>
              </Column>
            }
          >
            {/* Desktop Score Card */}
            <Row
              align="start"
              gap="40px"
              style={{
                background: `linear-gradient(135deg, ${theme().colors.surface} 0%, ${theme().colors.background} 100%)`,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '28px',
                padding: '36px',
              }}
            >
              {/* Circular Score */}
              <div
                role="img"
                aria-label={`Overall resume score: ${overallScore()} out of 100`}
                style={{
                  width: '140px',
                  height: '140px',
                  'border-radius': '50%',
                  background: `conic-gradient(${theme().colors.primary} ${overallScore() * 3.6}deg, ${theme().colors.background} 0deg)`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  position: 'relative',
                  'flex-shrink': 0,
                  'box-shadow': `0 0 40px ${theme().colors.primary}20`,
                }}
              >
                <div
                  style={{
                    width: '116px',
                    height: '116px',
                    'border-radius': '50%',
                    background: theme().colors.surface,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'flex-direction': 'column',
                    'box-shadow': 'inset 0 0 20px rgba(0,0,0,0.2)',
                  }}
                >
                  <span
                    style={{
                      'font-size': '44px',
                      'font-weight': 800,
                      color: theme().colors.primary,
                      'font-variant-numeric': 'tabular-nums',
                      'line-height': '1',
                    }}
                  >
                    {overallScore()}
                  </span>
                  <span
                    style={{
                      'font-size': '16px',
                      color: theme().colors.textMuted,
                      'font-variant-numeric': 'tabular-nums',
                    }}
                  >
                    /100
                  </span>
                </div>
              </div>

              {/* Score Details */}
              <Column gap="24px" style={{ flex: 1, 'min-width': 0 }}>
                <span
                  style={{ 'font-size': '24px', 'font-weight': 700, color: theme().colors.text }}
                >
                  Overall Resume Score
                </span>

                {/* Progress bars */}
                <Column gap="18px">
                  <For each={sectionStatuses()}>
                    {(section) => (
                      <Row align="center" gap="16px" style={{ height: '36px' }}>
                        <span
                          style={{
                            'font-size': '16px',
                            color: theme().colors.textMuted,
                            width: '120px',
                            'flex-shrink': 0,
                          }}
                        >
                          {section.name}
                        </span>
                        <div
                          role="progressbar"
                          aria-valuenow={section.score}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${section.name} score: ${section.score} percent`}
                          style={{
                            flex: 1,
                            height: '12px',
                            background: theme().colors.background,
                            'border-radius': '6px',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${section.score}%`,
                              background: getStatusColor(section.status),
                              transition: `width 0.5s ease`,
                              'border-radius': '6px',
                              'box-shadow': `0 0 12px ${getStatusColor(section.status)}40`,
                            }}
                          />
                        </div>
                        <span
                          style={{
                            'font-size': '18px',
                            'font-weight': 700,
                            color: theme().colors.text,
                            width: '44px',
                            'text-align': 'right',
                            'flex-shrink': 0,
                            'font-variant-numeric': 'tabular-nums',
                          }}
                        >
                          {section.score}
                        </span>
                      </Row>
                    )}
                  </For>
                </Column>

                {/* Priority CTA */}
                <Show when={lowestSection()}>
                  {(section) => (
                    <Row
                      align="center"
                      gap="24px"
                      style={{
                        'margin-top': '8px',
                        padding: '24px 28px',
                        background: `${getStatusColor(section().status)}10`,
                        'border-left': `4px solid ${getStatusColor(section().status)}`,
                        'border-radius': '16px',
                      }}
                    >
                      <Lightning size={28} weight="fill" color={getStatusColor(section().status)} />
                      <Column gap="6px" style={{ flex: 1 }}>
                        <span
                          style={{
                            'font-size': '19px',
                            'font-weight': 700,
                            color: theme().colors.text,
                          }}
                        >
                          Priority: {section().name}
                        </span>
                        <span style={{ 'font-size': '15px', color: theme().colors.textMuted }}>
                          Improving this section will boost your score most
                        </span>
                      </Column>
                      <button
                        onClick={() => handleCardClick(section())}
                        style={{
                          padding: '14px 28px',
                          background: getStatusColor(section().status),
                          border: 'none',
                          'border-radius': '9999px',
                          color: 'white',
                          cursor: 'pointer',
                          'min-height': '48px',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: '10px',
                          'font-size': '15px',
                          'font-weight': 700,
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {section().actionLabel}
                        <ArrowRight size={20} weight="bold" color="white" />
                      </button>
                    </Row>
                  )}
                </Show>
              </Column>
            </Row>
          </Show>

          {/* Contextual Score Message */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
            }}
          >
            <Lightning
              size={20}
              weight="fill"
              color={
                overallScore() >= 80 ? '#10B981' : overallScore() >= 50 ? '#F59E0B' : '#EF4444'
              }
            />
            <span
              style={{
                'font-size': '15px',
                'font-weight': 600,
                color: theme().colors.text,
              }}
            >
              {overallScore() >= 80
                ? 'Your resume is strong. Fine-tune sections to reach 90+.'
                : overallScore() >= 50
                  ? `Priority: ${lowestSection()?.name ?? 'work on empty sections'} — improving this will boost your score most.`
                  : 'Start by filling in the empty sections below.'}
            </span>
          </div>

          {/* Pro Tips Carousel — prominent, between score and cards */}
          <ProTipsCarousel />

          {/* Section Cards Grid - COMPACT MATCHING WIREFRAME */}
          <Grid columns={1} columnsMd={2} columnsLg={3} gap="20px">
            <For each={sectionStatuses()}>
              {(section) => {
                const [isHovered, setIsHovered] = createSignal(false);
                const Icon = section.icon;
                const statusColor = getStatusColor(section.status);

                return (
                  <Col>
                    <div
                      onMouseEnter={() => setIsHovered(true)}
                      onMouseLeave={() => setIsHovered(false)}
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        background: isHovered()
                          ? theme().colors.surface
                          : theme().colors.background,
                        border: `1px solid ${isHovered() ? theme().colors.primary : theme().colors.border}`,
                        'border-radius': '20px',
                        padding: '24px',
                        transition: 'all 0.3s ease',
                        transform: isHovered() ? 'translateY(-2px)' : 'translateY(0)',
                        'box-shadow': isHovered() ? '0 12px 32px rgba(0,0,0,0.25)' : 'none',
                        gap: '14px',
                      }}
                    >
                      {/* ROW 1: Icon + Title (LEFT) + Score (RIGHT) - NATIVE FLEX */}
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'space-between',
                          width: '100%',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '14px',
                          }}
                        >
                          <div
                            style={{
                              width: '48px',
                              height: '48px',
                              background: `${statusColor}12`,
                              'border-radius': '12px',
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              'flex-shrink': 0,
                            }}
                          >
                            <Icon size={24} color={statusColor} weight="duotone" />
                          </div>
                          <span
                            style={{
                              'font-size': '24px',
                              'font-weight': 800,
                              color: theme().colors.text,
                              'font-family': "'Inter', 'SF Pro Display', -apple-system, sans-serif",
                              'letter-spacing': '-0.02em',
                            }}
                          >
                            {section.name}
                          </span>
                        </div>

                        {/* Score on RIGHT - same row */}
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'baseline',
                            gap: '4px',
                            'flex-shrink': 0,
                          }}
                        >
                          <span
                            style={{
                              'font-size': '36px',
                              'font-weight': 800,
                              color: statusColor,
                              'font-variant-numeric': 'tabular-nums',
                              'line-height': '1',
                            }}
                          >
                            {section.score}
                          </span>
                          <span
                            style={{
                              'font-size': '14px',
                              'font-weight': 500,
                              color: theme().colors.textMuted,
                              'font-variant-numeric': 'tabular-nums',
                            }}
                          >
                            /100
                          </span>
                        </div>
                      </div>

                      {/* ROW 2: Status pill LEFT | Insights + AI RIGHT */}
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'space-between',
                          width: '100%',
                          gap: '10px',
                        }}
                      >
                        {/* LEFT: Status pill */}
                        <div
                          style={{
                            display: 'inline-flex',
                            'align-items': 'center',
                            gap: '8px',
                            padding: '8px 14px',
                            background: `${statusColor}10`,
                            'border-radius': '10px',
                            border: `1px solid ${statusColor}25`,
                            'flex-shrink': 0,
                          }}
                        >
                          <StatusIcon status={section.status} />
                          <span
                            style={{ 'font-size': '14px', 'font-weight': 600, color: statusColor }}
                          >
                            {getStatusLabel(section.status)}
                          </span>
                        </div>

                        {/* RIGHT: Insights + AI (horizontal, never wraps) */}
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '10px',
                            'flex-shrink': 0,
                          }}
                        >
                          <Show when={section.recommendations.length > 0}>
                            <InsightsTooltip
                              recommendations={section.recommendations}
                              color={statusColor}
                              themeFn={theme}
                            />
                          </Show>

                          <Show when={section.premiumFeature}>
                            <PremiumBadge />
                          </Show>
                        </div>
                      </div>

                      {/* ROW 3: Action Button */}
                      <button
                        onClick={() => handleCardClick(section)}
                        style={{
                          width: '100%',
                          padding: '14px 24px',
                          'min-height': '48px',
                          'border-radius': '12px',
                          border:
                            section.premiumFeature && !mutationAccess.allowed
                              ? `1px dashed ${theme().colors.border}`
                              : 'none',
                          background:
                            section.premiumFeature && !mutationAccess.allowed
                              ? 'transparent'
                              : theme().colors.primary,
                          color:
                            section.premiumFeature && !mutationAccess.allowed
                              ? theme().colors.textMuted
                              : theme().colors.background,
                          cursor: 'pointer',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: '10px',
                          'font-size': '15px',
                          'font-weight': 600,
                          transition: 'all 0.2s ease',
                          'margin-top': '4px',
                        }}
                        onTouchStart={(e) => {
                          e.currentTarget.style.transform = 'scale(0.98)';
                          e.currentTarget.style.opacity = '0.9';
                        }}
                        onTouchEnd={(e) => {
                          e.currentTarget.style.transform = 'scale(1)';
                          e.currentTarget.style.opacity = '1';
                        }}
                      >
                        <span>
                          {section.premiumFeature && !mutationAccess.allowed
                            ? `Unlock ${section.actionLabel}`
                            : section.actionLabel}
                        </span>
                        <Show when={section.premiumFeature && !mutationAccess.allowed}>
                          <Sparkle size={16} weight="duotone" color={theme().colors.textMuted} />
                        </Show>
                        <Show when={!section.premiumFeature || mutationAccess.allowed}>
                          <ArrowRight size={16} weight="bold" />
                        </Show>
                      </button>
                    </div>
                  </Col>
                );
              }}
            </For>
          </Grid>
        </Column>
      </Container>
    </>
  );
};

export default ResumeBuilderHub;
