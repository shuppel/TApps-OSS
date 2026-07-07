/**
 * UploadFileModal - Modal for uploading files with metadata
 *
 * Uses the existing Modal component for consistency.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal } from 'solid-js';
import { Modal, ThemeType } from './Modal';
import { IconFile, IconCheck, IconLoader } from '../../pipeline/ui/Icons';
import { calmTokens } from '@/theme/calm-tokens';

interface UploadFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: File | null;
  onUpload: (metadata: {
    name: string;
    description?: string;
    targetRole?: string;
    targetCompany?: string;
    tags: string[];
  }) => void;
  isUploading: boolean;
  uploadError: string | null;
  currentTheme: () => ThemeType;
}

export const UploadFileModal: Component<UploadFileModalProps> = (props) => {
  const [name, setName] = createSignal('');
  const [description, setDescription] = createSignal('');
  const [targetRole, setTargetRole] = createSignal('');
  const [targetCompany, setTargetCompany] = createSignal('');
  const [tags, setTags] = createSignal('');

  const handleSubmit = () => {
    const tagList = tags()
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    props.onUpload({
      name: name() || props.file?.name || 'Untitled',
      description: description() || undefined,
      targetRole: targetRole() || undefined,
      targetCompany: targetCompany() || undefined,
      tags: tagList,
    });
  };

  const reset = () => {
    setName('');
    setDescription('');
    setTargetRole('');
    setTargetCompany('');
    setTags('');
  };

  const handleClose = () => {
    if (!props.isUploading) {
      reset();
      props.onClose();
    }
  };

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={handleClose}
      title="Upload File"
      currentTheme={props.currentTheme}
      maxWidth="500px"
    >
      <Show when={props.file}>
        <div
          style={{
            padding: '16px',
            background: calmTokens.colors.surface,
            'border-radius': '8px',
            'margin-bottom': '24px',
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
          }}
        >
          <IconFile size={24} color={props.currentTheme().colors.primary} />
          <div style={{ flex: 1 }}>
            <div
              style={{
                'font-size': '14px',
                color: props.currentTheme().colors.text,
                'font-weight': '500',
              }}
            >
              {props.file!.name}
            </div>
            <div style={{ 'font-size': '12px', color: props.currentTheme().colors.textMuted }}>
              {(props.file!.size / 1024).toFixed(1)} KB
            </div>
          </div>
        </div>
      </Show>

      <Show when={props.uploadError}>
        <div
          style={{
            padding: '12px 16px',
            background: `${props.currentTheme().colors.error}10`,
            border: `1px solid ${props.currentTheme().colors.error}40`,
            'border-radius': '8px',
            'margin-bottom': '16px',
            'font-size': '14px',
            color: props.currentTheme().colors.error,
          }}
        >
          {props.uploadError}
        </div>
      </Show>

      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '600',
              color: props.currentTheme().colors.text,
              'margin-bottom': '8px',
            }}
          >
            Display Name *
          </label>
          <input
            type="text"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder="e.g., Resume for Google PM role"
            disabled={props.isUploading}
            style={{
              width: '100%',
              padding: '12px 16px',
              'font-size': '15px',
              background: calmTokens.colors.surface,
              border: `1px solid ${props.currentTheme().colors.border}`,
              'border-radius': '8px',
              color: props.currentTheme().colors.text,
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '600',
              color: props.currentTheme().colors.text,
              'margin-bottom': '8px',
            }}
          >
            Description
          </label>
          <textarea
            value={description()}
            onInput={(e) => setDescription(e.currentTarget.value)}
            placeholder="Brief description of this file..."
            rows={3}
            disabled={props.isUploading}
            style={{
              width: '100%',
              padding: '12px 16px',
              'font-size': '15px',
              background: calmTokens.colors.surface,
              border: `1px solid ${props.currentTheme().colors.border}`,
              'border-radius': '8px',
              color: props.currentTheme().colors.text,
              resize: 'vertical',
            }}
          />
        </div>

        <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '16px' }}>
          <div>
            <label
              style={{
                display: 'block',
                'font-size': '14px',
                'font-weight': '600',
                color: props.currentTheme().colors.text,
                'margin-bottom': '8px',
              }}
            >
              Target Role
            </label>
            <input
              type="text"
              value={targetRole()}
              onInput={(e) => setTargetRole(e.currentTarget.value)}
              placeholder="e.g., Product Manager"
              disabled={props.isUploading}
              style={{
                width: '100%',
                padding: '12px 16px',
                'font-size': '15px',
                background: calmTokens.colors.surface,
                border: `1px solid ${props.currentTheme().colors.border}`,
                'border-radius': '8px',
                color: props.currentTheme().colors.text,
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                'font-size': '14px',
                'font-weight': '600',
                color: props.currentTheme().colors.text,
                'margin-bottom': '8px',
              }}
            >
              Target Company
            </label>
            <input
              type="text"
              value={targetCompany()}
              onInput={(e) => setTargetCompany(e.currentTarget.value)}
              placeholder="e.g., Google"
              disabled={props.isUploading}
              style={{
                width: '100%',
                padding: '12px 16px',
                'font-size': '15px',
                background: calmTokens.colors.surface,
                border: `1px solid ${props.currentTheme().colors.border}`,
                'border-radius': '8px',
                color: props.currentTheme().colors.text,
              }}
            />
          </div>
        </div>

        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '600',
              color: props.currentTheme().colors.text,
              'margin-bottom': '8px',
            }}
          >
            Tags (comma separated)
          </label>
          <input
            type="text"
            value={tags()}
            onInput={(e) => setTags(e.currentTarget.value)}
            placeholder="e.g., cover-letter, 2024, senior-level"
            disabled={props.isUploading}
            style={{
              width: '100%',
              padding: '12px 16px',
              'font-size': '15px',
              background: calmTokens.colors.surface,
              border: `1px solid ${props.currentTheme().colors.border}`,
              'border-radius': '8px',
              color: props.currentTheme().colors.text,
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          'justify-content': 'flex-end',
          gap: '12px',
          'margin-top': '24px',
        }}
      >
        <button
          onClick={handleClose}
          disabled={props.isUploading}
          style={{
            padding: '12px 24px',
            background: calmTokens.colors.surface,
            border: `1px solid ${props.currentTheme().colors.border}`,
            'border-radius': '8px',
            color: props.currentTheme().colors.text,
            'font-size': '14px',
            'font-weight': '600',
            cursor: props.isUploading ? 'not-allowed' : 'pointer',
            opacity: props.isUploading ? 0.5 : 1,
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={props.isUploading || !name().trim()}
          style={{
            padding: '12px 24px',
            background: props.currentTheme().colors.primary,
            border: 'none',
            'border-radius': '8px',
            color: '#FFFFFF',
            'font-size': '14px',
            'font-weight': '600',
            cursor: props.isUploading || !name().trim() ? 'not-allowed' : 'pointer',
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            opacity: props.isUploading || !name().trim() ? 0.7 : 1,
          }}
        >
          <Show when={props.isUploading} fallback={<IconCheck size={16} />}>
            <IconLoader size={16} />
          </Show>
          {props.isUploading ? 'Uploading...' : 'Upload'}
        </button>
      </div>
    </Modal>
  );
};

export default UploadFileModal;
