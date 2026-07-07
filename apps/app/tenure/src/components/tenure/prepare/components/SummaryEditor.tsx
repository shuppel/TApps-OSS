/**
 * SummaryEditor - Modal for editing professional summary
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, Show } from 'solid-js';
import { Modal, ThemeType } from './Modal';
import { Grid, Col, Column } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';

export interface SummaryEditorProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: () => ThemeType;
  summary?: string;
  onSave: (summary: string) => void;
}

const MAX_CHARACTERS = 500;

export const SummaryEditor: Component<SummaryEditorProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();

  // Form state
  const [summaryText, setSummaryText] = createSignal('');

  // Validation state
  const [error, setError] = createSignal<string>('');

  // Track whether we've already populated from the initial summary
  const [hasPopulated, setHasPopulated] = createSignal(false);

  // Reset form when modal opens/closes or summary changes
  createEffect(() => {
    // Explicitly track both dependencies at top level for Solid reactivity
    const isOpen = props.isOpen;
    const summary = props.summary;

    if (!isOpen) {
      // Modal closed - reset tracking state
      setHasPopulated(false);
      return;
    }

    // Modal is open - only populate if we haven't already
    if (!hasPopulated()) {
      setSummaryText(summary ?? '');
      setHasPopulated(true);
    }
    setError('');
  });

  const validate = (): boolean => {
    if (!summaryText().trim()) {
      setError('Summary cannot be empty');
      return false;
    }
    setError('');
    return true;
  };

  const handleSave = () => {
    if (!validate()) return;

    props.onSave(summaryText().trim());
    props.onClose();
  };

  const handleCancel = () => {
    props.onClose();
  };

  const characterCount = () => summaryText().length;
  const isOverLimit = () => characterCount() > MAX_CHARACTERS;

  // Styles matching ExperienceEditor patterns
  const textareaStyle = (): Record<string, string> => ({
    width: '100%',
    padding: '12px 16px',
    background: theme().colors.background,
    border: error()
      ? '1px solid #EF4444'
      : isOverLimit()
        ? '1px solid #F59E0B'
        : `1px solid ${theme().colors.border}`,
    'border-radius': '10px',
    color: theme().colors.text,
    'font-size': '14px',
    'font-family': theme().fonts.body,
    outline: 'none',
    transition: 'border-color 0.15s ease',
    'box-sizing': 'border-box',
    resize: 'vertical',
    'line-height': '1.6',
    'min-height': isMobile() ? '100px' : '120px',
  });

  const labelStyle = (): Record<string, string> => ({
    display: 'block',
    'margin-bottom': '6px',
    'font-size': '13px',
    'font-weight': '500',
    'font-family': theme().fonts.body,
    color: theme().colors.textMuted,
  });

  const errorStyle = (): Record<string, string> => ({
    margin: '4px 0 0',
    'font-size': '12px',
    color: '#EF4444',
    'font-family': theme().fonts.body,
  });

  const helperStyle = (): Record<string, string> => ({
    display: 'flex',
    'justify-content': 'space-between',
    'align-items': 'center',
    margin: '6px 0 0',
    'font-size': '12px',
    color: isOverLimit() ? '#F59E0B' : theme().colors.textMuted,
    'font-family': theme().fonts.body,
  });

  const buttonPrimary = (): Record<string, string> => ({
    padding: '12px 24px',
    background: theme().colors.primary,
    border: 'none',
    'border-radius': '10px',
    color: theme().colors.background,
    'font-size': '14px',
    'font-family': theme().fonts.body,
    'font-weight': '600',
    cursor: 'pointer',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    transition: 'all 0.15s ease',
    opacity: isOverLimit() ? '0.5' : '1',
    'pointer-events': isOverLimit() ? 'none' : 'auto',
  });

  const buttonSecondary = (): Record<string, string> => ({
    padding: '12px 24px',
    background: 'transparent',
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '10px',
    color: theme().colors.text,
    'font-size': '14px',
    'font-family': theme().fonts.body,
    'font-weight': '500',
    cursor: 'pointer',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    transition: 'all 0.15s ease',
  });

  const modalTitle = () => (props.summary ? 'Edit Summary' : 'Add Summary');

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={modalTitle()}
      currentTheme={props.currentTheme}
      maxWidth="600px"
    >
      <Column gap="md">
        {/* Summary textarea */}
        <div>
          <label style={labelStyle()}>Professional Summary</label>
          <textarea
            value={summaryText()}
            onInput={(e) => setSummaryText(e.currentTarget.value)}
            placeholder="Write a brief summary of your professional background, key skills, and career goals..."
            rows={isMobile() ? 4 : 5}
            minLength={3}
            maxLength={1000}
            style={textareaStyle()}
          />
          <Show when={error()}>
            <p style={errorStyle()}>{error()}</p>
          </Show>
          <div style={helperStyle()}>
            <span>
              {isOverLimit()
                ? `${MAX_CHARACTERS} characters recommended`
                : 'Recommended: 50-200 characters'}
            </span>
            <span style={{ 'font-weight': isOverLimit() ? '600' : '400' }}>
              {characterCount()} / {MAX_CHARACTERS}
            </span>
          </div>
        </div>

        {/* Tips section */}
        <div
          style={{
            padding: '12px 16px',
            background: theme().colors.background,
            'border-radius': '8px',
            border: `1px solid ${theme().colors.border}`,
          }}
        >
          <p
            style={{
              margin: '0 0 8px 0',
              'font-size': '12px',
              'font-weight': '600',
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
              'text-transform': 'uppercase',
              'letter-spacing': '0.5px',
            }}
          >
            Tips for a great summary
          </p>
          <ul
            style={{
              margin: 0,
              'padding-left': '16px',
              'font-size': '12px',
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
              'line-height': '1.5',
            }}
          >
            <li>Focus on your most relevant skills and experience</li>
            <li>Include specific achievements with measurable results</li>
            <li>Tailor to your target role or industry</li>
            <li>Keep it concise - 2-4 sentences is ideal</li>
          </ul>
        </div>

        {/* Actions */}
        <Grid columns={2} gap="md" style={{ 'margin-top': '8px' }}>
          <Col>
            <button onClick={handleCancel} style={buttonSecondary()}>
              Cancel
            </button>
          </Col>
          <Col>
            <button onClick={handleSave} style={buttonPrimary()}>
              Save
            </button>
          </Col>
        </Grid>
      </Column>
    </Modal>
  );
};

export default SummaryEditor;
