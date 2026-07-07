/**
 * StoredFileCard - Display card for stored file variants
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For } from 'solid-js';
import { StoredFileVariant, StoredFileType } from '../../../../schemas/tenure/prepare.schema';
import {
  IconDownload,
  IconTrash,
  IconFilePdf,
  IconFileDoc,
  IconFileText,
} from '../../pipeline/ui/Icons';
import { formatDate, formatFileSize } from '../lib/format-utils';
import { calmTokens } from '@/theme/calm-tokens';

interface StoredFileCardProps {
  file: StoredFileVariant;
  onDownload: (file: StoredFileVariant) => void;
  onDelete: (id: string) => void;
  currentTheme: () => {
    colors: {
      text: string;
      textMuted: string;
      border: string;
      primary: string;
      error: string;
      surface: string;
    };
    fonts: { heading: string };
  };
}

const FILE_TYPE_ICONS: Record<StoredFileType, typeof IconFilePdf> = {
  pdf: IconFilePdf,
  docx: IconFileDoc,
  doc: IconFileDoc,
  md: IconFileText,
  txt: IconFileText,
};

const FILE_TYPE_LABELS: Record<StoredFileType, string> = {
  pdf: 'PDF',
  docx: 'DOCX',
  doc: 'DOC',
  md: 'Markdown',
  txt: 'Text',
};

const FILE_TYPE_COLORS: Record<StoredFileType, string> = {
  pdf: '#ef4444',
  docx: '#3b82f6',
  doc: '#3b82f6',
  md: '#10b981',
  txt: '#6b7280',
};

export const StoredFileCard: Component<StoredFileCardProps> = (props) => {
  const Icon = () => {
    const Component = FILE_TYPE_ICONS[props.file.fileType];
    return <Component size={20} color={FILE_TYPE_COLORS[props.file.fileType]} />;
  };

  return (
    <div
      style={{
        padding: '20px',
        background: calmTokens.colors.surfaceLight,
        border: `1px solid ${props.currentTheme().colors.border}`,
        'border-radius': '12px',
        transition: 'all 0.2s',
        display: 'flex',
        'flex-direction': 'column',
        gap: '12px',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = calmTokens.colors.surface;
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = calmTokens.shadows.md;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = calmTokens.colors.surfaceLight;
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div style={{ display: 'flex', gap: '12px', 'align-items': 'flex-start' }}>
        <div
          style={{
            'flex-shrink': 0,
            padding: '8px',
            background: `${FILE_TYPE_COLORS[props.file.fileType]}15`,
            'border-radius': '8px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          <Icon />
        </div>
        <div style={{ flex: 1, 'min-width': 0 }}>
          <h3
            style={{
              margin: '0 0 4px',
              'font-size': '16px',
              color: props.currentTheme().colors.text,
              'font-family': props.currentTheme().fonts.heading,
              'font-weight': '600',
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
            }}
            title={props.file.name}
          >
            {props.file.name}
          </h3>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'flex-wrap': 'wrap',
            }}
          >
            <span style={{ 'font-size': '12px', color: props.currentTheme().colors.textMuted }}>
              {FILE_TYPE_LABELS[props.file.fileType]}
            </span>
            <span style={{ color: props.currentTheme().colors.border }}>|</span>
            <span style={{ 'font-size': '12px', color: props.currentTheme().colors.textMuted }}>
              {formatFileSize(props.file.fileSize)}
            </span>
          </div>
        </div>
      </div>

      <Show when={props.file.description}>
        <p
          style={{
            margin: 0,
            'font-size': '13px',
            color: props.currentTheme().colors.textMuted,
            'line-height': '1.5',
            display: '-webkit-box',
            '-webkit-line-clamp': '2',
            '-webkit-box-orient': 'vertical',
            overflow: 'hidden',
          }}
        >
          {props.file.description}
        </p>
      </Show>

      <Show when={props.file.targetRole || props.file.targetCompany}>
        <div
          style={{
            display: 'flex',
            'flex-wrap': 'wrap',
            gap: '6px',
          }}
        >
          <Show when={props.file.targetRole}>
            <span
              style={{
                padding: '4px 8px',
                background: calmTokens.colors.surface,
                border: `1px solid ${props.currentTheme().colors.border}`,
                'border-radius': '4px',
                'font-size': '11px',
                color: props.currentTheme().colors.textMuted,
              }}
            >
              {props.file.targetRole}
            </span>
          </Show>
          <Show when={props.file.targetCompany}>
            <span
              style={{
                padding: '4px 8px',
                background: calmTokens.colors.surface,
                border: `1px solid ${props.currentTheme().colors.border}`,
                'border-radius': '4px',
                'font-size': '11px',
                color: props.currentTheme().colors.textMuted,
              }}
            >
              @ {props.file.targetCompany}
            </span>
          </Show>
        </div>
      </Show>

      <Show when={props.file.tags.length > 0}>
        <div
          style={{
            display: 'flex',
            'flex-wrap': 'wrap',
            gap: '4px',
          }}
        >
          <For each={props.file.tags}>
            {(tag) => (
              <span
                style={{
                  padding: '2px 6px',
                  background: `${props.currentTheme().colors.primary}10`,
                  'border-radius': '3px',
                  'font-size': '10px',
                  color: props.currentTheme().colors.primary,
                }}
              >
                {tag}
              </span>
            )}
          </For>
        </div>
      </Show>

      <div
        style={{
          'padding-top': '12px',
          'border-top': `1px solid ${props.currentTheme().colors.border}`,
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
        }}
      >
        <span style={{ 'font-size': '12px', color: props.currentTheme().colors.textMuted }}>
          Added {formatDate(props.file.createdAt)}
        </span>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => props.onDownload(props.file)}
            style={{
              padding: '8px',
              background: 'transparent',
              border: `1px solid ${props.currentTheme().colors.border}`,
              'border-radius': '6px',
              color: props.currentTheme().colors.text,
              cursor: 'pointer',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = props.currentTheme().colors.primary;
              e.currentTarget.style.borderColor = 'transparent';
              e.currentTarget.style.color = '#FFFFFF';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.borderColor = props.currentTheme().colors.border;
              e.currentTarget.style.color = props.currentTheme().colors.text;
            }}
            title="Download file"
            aria-label="Download file"
          >
            <IconDownload size={14} />
          </button>

          <button
            onClick={() => props.onDelete(props.file.id)}
            style={{
              padding: '8px',
              background: 'transparent',
              border: `1px solid ${props.currentTheme().colors.border}`,
              'border-radius': '6px',
              color: props.currentTheme().colors.error || '#ef4444',
              cursor: 'pointer',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = `${props.currentTheme().colors.error}20`;
              e.currentTarget.style.borderColor = props.currentTheme().colors.error;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.borderColor = props.currentTheme().colors.border;
            }}
            title="Delete file"
            aria-label="Delete file"
          >
            <IconTrash size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default StoredFileCard;
