/**
 * PasteTextPanel - Text-based resume input with AI parse trigger
 *
 * Pure presentation: receives text state and callbacks from the parent.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component } from 'solid-js';
import { calmTokens } from '@/theme/calm-tokens';

interface PasteTextPanelProps {
  text: string;
  onTextChange: (text: string) => void;
  isParsing: boolean;
  onParse: () => void;
  theme: {
    colors: {
      primary: string;
      text: string;
      textOnPrimary: string;
      border: string;
    };
    fonts: { body: string };
  };
}

export const PasteTextPanel: Component<PasteTextPanelProps> = (props) => {
  const canParse = () => props.text.trim().length > 0 && !props.isParsing;

  return (
    <div>
      <textarea
        value={props.text}
        onInput={(e) => props.onTextChange(e.currentTarget.value)}
        placeholder="Paste your resume text here..."
        rows={12}
        style={{
          width: '100%',
          padding: '16px',
          background: calmTokens.colors.surfaceLight,
          border: `1px solid ${props.theme.colors.border}`,
          'border-radius': '12px',
          color: props.theme.colors.text,
          'font-size': '14px',
          'font-family': props.theme.fonts.body,
          resize: 'vertical',
          outline: 'none',
          'box-sizing': 'border-box',
        }}
      />
      <button
        onClick={() => props.onParse()}
        disabled={!canParse()}
        class="pipeline-btn"
        style={{
          'margin-top': '16px',
          padding: '14px 28px',
          background: props.theme.colors.primary,
          border: 'none',
          'border-radius': '10px',
          color: props.theme.colors.textOnPrimary,
          'font-size': '15px',
          'font-weight': '600',
          cursor: canParse() ? 'pointer' : 'not-allowed',
          opacity: canParse() ? 1 : 0.5,
          width: '100%',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {props.isParsing ? 'Parsing...' : 'Parse Resume with AI'}
      </button>
    </div>
  );
};
