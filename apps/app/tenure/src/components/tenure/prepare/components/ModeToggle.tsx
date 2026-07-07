/**
 * ModeToggle - File upload vs text paste selector
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component } from 'solid-js';
import { IconUpload, IconFileText } from '../../pipeline/ui/Icons';
import { calmTokens } from '@/theme/calm-tokens';

export type UploadMode = 'file' | 'text';

interface ModeToggleProps {
  mode: UploadMode;
  onModeChange: (mode: UploadMode) => void;
  theme: {
    colors: {
      primary: string;
      text: string;
      textOnPrimary: string;
      textMuted: string;
      border: string;
    };
  };
}

export const ModeToggle: Component<ModeToggleProps> = (props) => {
  const isFile = () => props.mode === 'file';

  const buttonStyle = (active: boolean) => ({
    padding: '12px 24px',
    background: active ? props.theme.colors.primary : calmTokens.colors.surfaceLight,
    border: `1px solid ${active ? props.theme.colors.primary : props.theme.colors.border}`,
    'border-radius': '8px',
    color: active ? props.theme.colors.textOnPrimary : props.theme.colors.textMuted,
    cursor: 'pointer' as const,
    'font-size': '14px',
    'font-weight': '600',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    display: 'flex' as const,
    'align-items': 'center' as const,
    gap: '8px',
  });

  return (
    <div
      style={{ display: 'flex', gap: '12px', 'margin-bottom': '24px', 'justify-content': 'center' }}
    >
      <button onClick={() => props.onModeChange('file')} style={buttonStyle(isFile())}>
        <IconUpload size={16} /> Upload File
      </button>
      <button onClick={() => props.onModeChange('text')} style={buttonStyle(!isFile())}>
        <IconFileText size={16} /> Paste Text
      </button>
    </div>
  );
};
