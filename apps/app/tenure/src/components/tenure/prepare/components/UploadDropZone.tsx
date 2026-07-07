/**
 * UploadDropZone - Drag-and-drop file upload surface
 *
 * Pure presentation: receives all state and callbacks from the parent.
 * No side-effects, no store access.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { IconUpload, IconFileText } from '../../pipeline/ui/Icons';
import { calmTokens } from '@/theme/calm-tokens';

const ACCEPTED_TYPES = '.pdf,.docx,.txt';

interface UploadDropZoneProps {
  isDragging: boolean;
  selectedFile: File | null;
  isUploading: boolean;
  isParsing: boolean;
  uploadProgress: number;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onFileInput: (e: Event) => void;
  theme: {
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      border: string;
    };
    fonts: { heading: string };
  };
}

export const UploadDropZone: Component<UploadDropZoneProps> = (props) => {
  const dropBorder = () =>
    props.isDragging
      ? `2px dashed ${props.theme.colors.primary}`
      : `2px dashed ${props.theme.colors.border}`;

  const dropBg = () =>
    props.isDragging ? `${props.theme.colors.primary}10` : calmTokens.colors.surfaceLight;

  return (
    <div
      onDragOver={(e) => props.onDragOver(e)}
      onDragLeave={(e) => props.onDragLeave(e)}
      onDrop={(e) => props.onDrop(e)}
      onClick={() => document.getElementById('resume-file-input')?.click()}
      style={{
        position: 'relative',
        border: dropBorder(),
        'border-radius': '16px',
        padding: '48px 32px',
        'text-align': 'center',
        background: dropBg(),
        transition: 'all 0.3s',
        cursor: 'pointer',
      }}
    >
      <input
        id="resume-file-input"
        type="file"
        accept={ACCEPTED_TYPES}
        onChange={(e) => props.onFileInput(e)}
        style={{ display: 'none' }}
      />

      <Show when={!props.selectedFile && !props.isUploading && !props.isParsing}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            gap: '16px',
          }}
        >
          <IconUpload size={48} color={props.theme.colors.primary} />
          <div>
            <h3
              style={{
                margin: '0 0 8px',
                'font-size': '20px',
                color: props.theme.colors.text,
                'font-family': props.theme.fonts.heading,
              }}
            >
              Drop your resume here
            </h3>
            <p style={{ margin: 0, 'font-size': '14px', color: props.theme.colors.textMuted }}>
              or click to browse
            </p>
          </div>
          <p
            style={{ margin: '16px 0 0', 'font-size': '13px', color: props.theme.colors.textMuted }}
          >
            Supports PDF, DOCX, TXT • Max 10MB
          </p>
        </div>
      </Show>

      <Show when={props.selectedFile && !props.isParsing}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            gap: '12px',
          }}
        >
          <IconFileText size={48} color={props.theme.colors.primary} />
          <div>
            <p
              style={{
                margin: 0,
                'font-size': '16px',
                color: props.theme.colors.text,
                'font-weight': '600',
              }}
            >
              {props.selectedFile!.name}
            </p>
            <p
              style={{
                margin: '4px 0 0',
                'font-size': '13px',
                color: props.theme.colors.textMuted,
              }}
            >
              {(props.selectedFile!.size / 1024).toLocaleString('en-US', {
                maximumFractionDigits: 0,
              })}{' '}
              KB
            </p>
          </div>
        </div>
      </Show>

      <Show when={props.isUploading}>
        <UploadProgress progress={props.uploadProgress} theme={props.theme} />
      </Show>

      <Show when={props.isParsing}>
        <ParseProgress progress={props.uploadProgress} theme={props.theme} />
      </Show>
    </div>
  );
};

const UploadProgress: Component<{ progress: number; theme: UploadDropZoneProps['theme'] }> = (
  props
) => (
  <div
    style={{ display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '16px' }}
  >
    <div style={{ 'font-size': '16px', color: props.theme.colors.text }}>Uploading...</div>
    <ProgressBar progress={props.progress} color={props.theme.colors.primary} />
    <p style={{ margin: 0, 'font-size': '13px', color: props.theme.colors.textMuted }}>
      {props.progress}%
    </p>
  </div>
);

const ParseProgress: Component<{ progress: number; theme: UploadDropZoneProps['theme'] }> = (
  props
) => (
  <div
    style={{ display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '16px' }}
  >
    <div
      style={{
        width: '48px',
        height: '48px',
        border: `4px solid ${props.theme.colors.primary}`,
        'border-top-color': 'transparent',
        'border-radius': '50%',
        animation: 'spin 1s linear infinite',
      }}
    />
    <div style={{ 'font-size': '16px', color: props.theme.colors.text }}>
      AI is analyzing your resume...
    </div>
    <ProgressBar progress={props.progress} color={props.theme.colors.primary} />
    <p style={{ margin: 0, 'font-size': '13px', color: props.theme.colors.textMuted }}>
      Extracting experiences, skills, and keywords...
    </p>
  </div>
);

const ProgressBar: Component<{ progress: number; color: string }> = (props) => (
  <div
    style={{
      width: '100%',
      'max-width': '400px',
      height: '8px',
      background: calmTokens.colors.border,
      'border-radius': '4px',
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        width: `${props.progress}%`,
        height: '100%',
        background: props.color,
        transition: 'width 0.3s',
      }}
    />
  </div>
);
