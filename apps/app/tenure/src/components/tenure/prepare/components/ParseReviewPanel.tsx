/**
 * ParseReviewPanel - Orchestrator component for reviewing parsed resume data
 *
 * Provides tabbed interface for reviewing and editing parsed resume sections:
 * - Experience: Work history with titles, companies, and dates
 * - Education: Degrees, institutions, and certifications
 * - Skills: Technical and soft skills extracted from resume
 * - Summary: Professional summary/objective statement
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, JSX } from 'solid-js';
import { FluidCard } from '../../ui';
import {
  IconBriefcase,
  IconFileText,
  IconZap,
  IconUser,
  IconPlus,
  IconCheckCircle,
} from '../../pipeline/ui/Icons';
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '../../../../theme/mobile-tokens';
// v1.2.0: Switched from legacy localStorage store to the IDB-backed store.
// Ensures this component reads the same reactive state that PrepareApp writes
// via `prepareStoreV2` — previously the two imports were different stores.
import { prepareStoreV2 as prepareStore } from '../store-idb';
import { ExperienceViewer } from './ExperienceViewer';
import { EducationViewer } from './EducationViewer';
import { SkillsViewer } from './SkillsViewer';
import { CertificationsViewer } from './CertificationsViewer';
import { WorkExperience, Education } from '../../../../schemas/tenure/common.schema';
import type { Theme } from '../../../../theme/types';
import { calmTokens } from '@/theme/calm-tokens';

// ============================================================================
// TYPES
// ============================================================================

type TabId = 'experience' | 'education' | 'skills' | 'certifications' | 'summary';

interface TabConfig {
  id: TabId;
  label: string;
  icon: Component<{ size?: number; color?: string }>;
}

// Extended theme type that includes the extra properties PrepareApp provides
export type ExtendedTheme = Theme & {
  colors: Theme['colors'] & {
    textOnPrimary: string;
    success: string;
    error: string;
  };
  gradients: {
    primary: string;
  };
};

interface ParseReviewPanelProps {
  currentTheme: () => ExtendedTheme;
  onContinue?: () => void;

  // Experience handlers
  onAddExperience: () => void;
  onEditExperience: (exp: WorkExperience) => void;
  onDeleteExperience: (id: string) => void;
  onReorderExperiences?: (ids: string[]) => void;

  // Education handlers
  onAddEducation: () => void;
  onEditEducation: (edu: Education) => void;
  onDeleteEducation: (id: string) => void;
  onReorderEducation?: (ids: string[]) => void;

  // Summary handlers
  onEditSummary: () => void;
  onAddSummary: () => void;
}

// ============================================================================
// TAB CONFIGURATION
// ============================================================================

const TABS: TabConfig[] = [
  { id: 'experience', label: 'Experience', icon: IconBriefcase },
  { id: 'education', label: 'Education', icon: IconFileText },
  { id: 'skills', label: 'Skills', icon: IconZap },
  { id: 'certifications', label: 'Certifications', icon: IconCheckCircle },
  { id: 'summary', label: 'Summary', icon: IconUser },
];

// ============================================================================
// COMPONENT
// ============================================================================

export const ParseReviewPanel: Component<ParseReviewPanelProps> = (props) => {
  const isMobile = useMobile();
  const [activeTab, setActiveTab] = createSignal<TabId>('experience');

  // ---------------------------------------------------------------------------
  // DATA ACCESSORS
  // ---------------------------------------------------------------------------

  const parsedSections = () => prepareStore.state.masterResume?.parsedSections;

  const getTabCount = (tabId: TabId): number => {
    const sections = parsedSections();
    if (!sections) return 0;

    switch (tabId) {
      case 'experience':
        return sections.experience?.length ?? 0;
      case 'education':
        return sections.education?.length ?? 0;
      case 'skills':
        return sections.skills?.length ?? 0;
      case 'certifications':
        return sections.certifications?.length ?? 0;
      case 'summary':
        return sections.summary ? 1 : 0;
      default:
        return 0;
    }
  };

  // ---------------------------------------------------------------------------
  // STYLES
  // ---------------------------------------------------------------------------

  const containerStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'flex-direction': 'column',
    gap: '24px',
    width: '100%',
  });

  const tabBarStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    gap: '8px',
    padding: '6px',
    background: calmTokens.colors.surfaceLight,
    'border-radius': '16px',
    border: `1px solid ${calmTokens.colors.borderSubtle}`,
  });

  const tabStyle = (isActive: boolean): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    gap: '8px',
    padding: '12px 20px',
    'border-radius': '12px',
    border: 'none',
    background: isActive
      ? `linear-gradient(135deg, ${props.currentTheme().colors.primary}25, ${props.currentTheme().colors.primary}15)`
      : 'transparent',
    color: isActive ? props.currentTheme().colors.primary : props.currentTheme().colors.textMuted,
    'font-family': props.currentTheme().fonts.body,
    'font-size': '14px',
    'font-weight': isActive ? '600' : '500',
    cursor: 'pointer',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    'box-shadow': isActive ? `0 0 20px ${props.currentTheme().colors.primary}20` : 'none',
  });

  const badgeStyle = (isActive: boolean): JSX.CSSProperties => ({
    display: 'inline-flex',
    'align-items': 'center',
    'justify-content': 'center',
    'min-width': '22px',
    height: '22px',
    padding: '0 6px',
    'border-radius': '11px',
    background: isActive ? props.currentTheme().colors.primary : calmTokens.colors.borderStrong,
    color: isActive
      ? props.currentTheme().colors.textOnPrimary
      : props.currentTheme().colors.textMuted,
    'font-size': '12px',
    'font-weight': '600',
  });

  const contentAreaStyle = (): JSX.CSSProperties => ({
    'min-height': '400px',
    // Add padding on web only, mobile stays edge-to-edge
    padding: isMobile() ? '0' : '24px',
  });

  const sectionHeaderStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'space-between',
    'margin-bottom': '20px',
  });

  const headingStyle = (): JSX.CSSProperties => ({
    'font-family': props.currentTheme().fonts.heading,
    'font-size': '20px',
    'font-weight': '600',
    color: props.currentTheme().colors.text,
    margin: '0',
  });

  const itemCountStyle = (): JSX.CSSProperties => ({
    'font-size': '14px',
    color: props.currentTheme().colors.textMuted,
  });

  const summaryTextStyle = (): JSX.CSSProperties => ({
    'font-size': '15px',
    'line-height': '1.7',
    color: props.currentTheme().colors.text,
    background: calmTokens.colors.surfaceLight,
    padding: '20px',
    'border-radius': '12px',
    border: `1px solid ${calmTokens.colors.borderSubtle}`,
    'margin-bottom': '20px',
  });

  const emptyStateStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'flex-direction': 'column',
    'align-items': 'center',
    'justify-content': 'center',
    padding: '60px 20px',
    color: props.currentTheme().colors.textMuted,
    'text-align': 'center',
  });

  const addButtonStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    gap: '8px',
    padding: '12px 20px',
    background: 'transparent',
    border: `1px dashed ${props.currentTheme().colors.border}`,
    'border-radius': '12px',
    color: props.currentTheme().colors.textMuted,
    'font-size': '14px',
    'font-weight': '500',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    width: '100%',
    'justify-content': 'center',
  });

  // ---------------------------------------------------------------------------
  // RENDER HELPERS
  // ---------------------------------------------------------------------------

  const renderExperienceTab = () => {
    const experiences = parsedSections()?.experience ?? [];
    return (
      <ExperienceViewer
        experiences={experiences}
        currentTheme={props.currentTheme}
        onEdit={props.onEditExperience}
        onDelete={props.onDeleteExperience}
        onAdd={props.onAddExperience}
        onReorder={props.onReorderExperiences}
      />
    );
  };

  const renderEducationTab = () => {
    const education = parsedSections()?.education ?? [];
    return (
      <EducationViewer
        education={education}
        currentTheme={props.currentTheme}
        onEdit={props.onEditEducation}
        onDelete={props.onDeleteEducation}
        onAdd={props.onAddEducation}
        onReorder={props.onReorderEducation}
      />
    );
  };

  const renderSkillsTab = () => {
    const skills = parsedSections()?.skills ?? [];
    return <SkillsViewer skills={skills} currentTheme={props.currentTheme} />;
  };

  const renderCertificationsTab = () => {
    const certifications = parsedSections()?.certifications ?? [];
    return (
      <CertificationsViewer certifications={certifications} currentTheme={props.currentTheme} />
    );
  };

  const renderSummaryTab = () => {
    const summary = parsedSections()?.summary;

    return (
      <div>
        <div style={sectionHeaderStyle()}>
          <h3 style={headingStyle()}>Professional Summary</h3>
          <span style={itemCountStyle()}>{summary ? '1 summary' : 'No summary'}</span>
        </div>

        <Show
          when={summary}
          fallback={
            <div style={emptyStateStyle()}>
              <IconUser size={48} color={props.currentTheme().colors.textMuted} />
              <p style={{ margin: '16px 0 0 0' }}>No summary found</p>
              <p style={{ margin: '8px 0 0 0', 'font-size': '13px' }}>
                Add a professional summary to highlight your qualifications
              </p>
            </div>
          }
        >
          <div style={summaryTextStyle()}>{summary}</div>
        </Show>

        <button
          style={addButtonStyle()}
          class="pipeline-btn"
          onClick={() => (summary ? props.onEditSummary() : props.onAddSummary())}
        >
          <IconPlus size={18} />
          {summary ? 'Edit Summary' : 'Add Summary'}
        </button>
      </div>
    );
  };

  const renderTabContent = () => {
    switch (activeTab()) {
      case 'experience':
        return renderExperienceTab();
      case 'education':
        return renderEducationTab();
      case 'skills':
        return renderSkillsTab();
      case 'certifications':
        return renderCertificationsTab();
      case 'summary':
        return renderSummaryTab();
      default:
        return null;
    }
  };

  // ---------------------------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------------------------

  return (
    <div style={containerStyle()}>
      {/* Mobile: Dropdown Navigation */}
      <Show when={isMobile()}>
        <div
          style={{
            padding: '0 0 8px 0',
          }}
        >
          <select
            value={activeTab()}
            onChange={(e) => setActiveTab(e.currentTarget.value as TabId)}
            style={{
              width: '100%',
              padding: '14px 16px',
              'font-size': '15px',
              'font-family': mobileTokens.fonts.body,
              'font-weight': '500',
              color: props.currentTheme().colors.text,
              // Combined background: arrow on top, gradient underneath
              'background-image': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='${encodeURIComponent(props.currentTheme().colors.textMuted)}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"), linear-gradient(135deg, ${calmTokens.colors.surface}, ${calmTokens.colors.surfaceElevated})`,
              'background-repeat': 'no-repeat, no-repeat',
              'background-position': 'right 12px center, 0 0',
              'background-size': '20px, 100% 100%',
              'backdrop-filter': 'blur(12px)',
              '-webkit-backdrop-filter': 'blur(12px)',
              border: `1px solid ${props.currentTheme().colors.border}`,
              'border-radius': '12px',
              cursor: 'pointer',
              // Custom dropdown arrow
              appearance: 'none',
              '-webkit-appearance': 'none',
              'padding-right': '44px',
            }}
          >
            <For each={TABS}>
              {(tab) => {
                const count = () => getTabCount(tab.id);
                return (
                  <option value={tab.id}>
                    {tab.label} ({count()})
                  </option>
                );
              }}
            </For>
          </select>
        </div>
      </Show>

      {/* Desktop: Tab Navigation */}
      <Show when={!isMobile()}>
        <div style={tabBarStyle()}>
          <For each={TABS}>
            {(tab) => {
              const isActive = () => activeTab() === tab.id;
              const count = () => getTabCount(tab.id);
              const TabIcon = tab.icon;

              return (
                <button
                  style={tabStyle(isActive())}
                  onClick={() => setActiveTab(tab.id)}
                  class="pipeline-tab"
                >
                  <TabIcon
                    size={18}
                    color={
                      isActive()
                        ? props.currentTheme().colors.primary
                        : props.currentTheme().colors.textMuted
                    }
                  />
                  <span>{tab.label}</span>
                  <span style={badgeStyle(isActive())}>{count()}</span>
                </button>
              );
            }}
          </For>
        </div>
      </Show>

      {/* Content Area - Invisible container, edge-to-edge on mobile */}
      <FluidCard
        variant="ghost"
        style={{
          padding: '0',
          background: 'transparent',
          border: 'none',
          'box-shadow': 'none',
        }}
      >
        <div style={contentAreaStyle()}>{renderTabContent()}</div>
      </FluidCard>
    </div>
  );
};

export default ParseReviewPanel;
