/**
 * ResumeSessionPrompt - Prompt to resume previous wizard session
 *
 * Displays when user returns to wizard with an active session saved in IDB.
 * Follows local-first principles: restore instantly without re-fetching.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import type { WizardSession } from '../../../../schemas/tenure/prepare.schema';
import { IconFileText, IconClock, IconChevronRight } from '../../pipeline/ui/Icons';
import { calmTokens } from '@/theme/calm-tokens';

interface ResumeSessionPromptProps {
  session: WizardSession;
  onResume: () => void;
  onDiscard: () => void;
  currentTheme: () => {
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      surface: string;
      border: string;
      success: string;
    };
    fonts: {
      body: string;
      heading: string;
    };
    gradients: {
      primary: string;
    };
  };
}

export const ResumeSessionPrompt: Component<ResumeSessionPromptProps> = (props) => {
  const theme = () => props.currentTheme();
  const session = () => props.session;

  const formatTimeAgo = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    return `${Math.floor(diffHours / 24)} days ago`;
  };

  const getProgressLabel = (step: WizardSession['currentWizardStep']): string => {
    switch (step) {
      case 'input':
        return 'Job description entered';
      case 'analyzing':
        return 'Analysis in progress';
      case 'results':
        return 'Results ready to review';
      case 'complete':
        return 'Tailoring complete';
      default:
        return 'In progress';
    }
  };

  const truncate = (text: string, maxLen: number): string => {
    if (text.length <= maxLen) return text;
    return text.substring(0, maxLen).trim() + '...';
  };

  return (
    <div
      style={{
        padding: '24px',
        background: `linear-gradient(135deg, ${theme().colors.primary}08, ${calmTokens.semantic.successBg})`,
        border: `2px solid ${theme().colors.primary}`,
        'border-radius': '16px',
        'margin-bottom': '24px',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'flex-start', gap: '16px' }}>
        {/* Icon */}
        <div
          style={{
            'flex-shrink': 0,
            width: '48px',
            height: '48px',
            'border-radius': '12px',
            background: theme().gradients.primary,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          <IconFileText size={24} color={theme().colors.textOnPrimary} />
        </div>

        {/* Content */}
        <div style={{ flex: 1, 'min-width': 0 }}>
          <h3
            style={{
              margin: '0 0 4px',
              'font-size': '18px',
              'font-weight': '600',
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Resume Your Tailoring Session?
          </h3>

          <Show when={session().targetRole || session().targetCompany}>
            <p
              style={{
                margin: '0 0 8px',
                'font-size': '14px',
                color: theme().colors.textMuted,
              }}
            >
              <Show when={session().targetRole}>{session().targetRole}</Show>
              <Show when={session().targetRole && session().targetCompany}> at </Show>
              <Show when={session().targetCompany}>{session().targetCompany}</Show>
            </p>
          </Show>

          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              'margin-bottom': '12px',
            }}
          >
            <span
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '4px',
                'font-size': '13px',
                color: theme().colors.textMuted,
              }}
            >
              <IconClock size={14} color={theme().colors.textMuted} />
              {formatTimeAgo(session().updatedAt)}
            </span>
            <span
              style={{
                'font-size': '12px',
                'font-weight': '500',
                padding: '4px 10px',
                'border-radius': '6px',
                background: calmTokens.semantic.infoBg,
                color: calmTokens.semantic.info,
              }}
            >
              {getProgressLabel(session().currentWizardStep)}
            </span>
          </div>

          <Show when={session().jobDescription.length > 50}>
            <p
              style={{
                margin: '0 0 16px',
                'font-size': '13px',
                color: theme().colors.textMuted,
                'font-style': 'italic',
                'line-height': '1.5',
              }}
            >
              "{truncate(session().jobDescription, 120)}"
            </p>
          </Show>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={props.onResume}
              style={{
                padding: '12px 20px',
                background: theme().gradients.primary,
                border: 'none',
                'border-radius': '10px',
                color: theme().colors.textOnPrimary,
                'font-size': '14px',
                'font-weight': '600',
                cursor: 'pointer',
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.02)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              Resume Session
              <IconChevronRight size={16} color={theme().colors.textOnPrimary} />
            </button>
            <button
              onClick={props.onDiscard}
              style={{
                padding: '12px 20px',
                background: 'transparent',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '10px',
                color: theme().colors.textMuted,
                'font-size': '14px',
                'font-weight': '500',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = calmTokens.colors.surface;
                e.currentTarget.style.color = theme().colors.text;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = theme().colors.textMuted;
              }}
            >
              Start Fresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
