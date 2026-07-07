/**
 * Restore Version Modal
 *
 * Confirmation dialog for restoring a resume version.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show } from 'solid-js';
import type { ResumeVersion } from './resume-repository';

interface RestoreVersionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  version: ResumeVersion | null;
}

export function RestoreVersionModal(props: RestoreVersionModalProps) {
  const version = props.version;

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <Show when={props.isOpen && props.version}>
      <div
        onClick={props.onClose}
        style={{
          position: 'fixed',
          inset: 0,
          'background-color': 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'z-index': 1000,
          padding: '16px',
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            'background-color': 'white',
            'border-radius': '12px',
            'max-width': '480px',
            width: '100%',
            'box-shadow': '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '24px 24px 0 24px',
            }}
          >
            <h2
              style={{
                margin: 0,
                'font-size': '20px',
                'font-weight': 600,
                color: '#111827',
              }}
            >
              Restore Version?
            </h2>
          </div>

          {/* Content */}
          <div
            style={{
              padding: '16px 24px',
            }}
          >
            <p
              style={{
                margin: '0 0 16px 0',
                color: '#4B5563',
                'font-size': '14px',
                'line-height': '1.5',
              }}
            >
              You are about to restore your resume to the state it was in on{' '}
              <strong>
                {formatDate(version!.createdAt)} at {formatTime(version!.createdAt)}
              </strong>
              .
            </p>

            <div
              style={{
                padding: '12px',
                'border-radius': '8px',
                'background-color': '#FEF3C7',
                border: '1px solid #FCD34D',
                color: '#92400E',
                'font-size': '13px',
              }}
            >
              <strong>Warning:</strong> Your current resume state will be saved as a new version
              before restoring. This ensures you can undo this action later.
            </div>

            <Show when={version!.variantCount > 0}>
              <div
                style={{
                  'margin-top': '16px',
                  padding: '12px',
                  'border-radius': '8px',
                  'background-color': '#F3F4F6',
                  'font-size': '13px',
                  color: '#374151',
                }}
              >
                <div>
                  <strong>Version details:</strong>
                </div>
                <div style={{ 'margin-top': '4px' }}>• {version!.variantCount} variants</div>
                <div>• {version!.experienceCount} experiences</div>
                <Show when={version!.isMutation}>
                  <div>• Created by AI mutation</div>
                </Show>
              </div>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '0 24px 24px 24px',
              display: 'flex',
              gap: '12px',
              'justify-content': 'flex-end',
            }}
          >
            <button
              onClick={props.onClose}
              style={{
                padding: '10px 20px',
                'border-radius': '8px',
                border: '1px solid #D1D5DB',
                'background-color': 'white',
                color: '#374151',
                cursor: 'pointer',
                'font-size': '14px',
                'font-weight': 500,
              }}
            >
              Cancel
            </button>

            <button
              onClick={props.onConfirm}
              style={{
                padding: '10px 20px',
                'border-radius': '8px',
                border: 'none',
                'background-color': '#10B981',
                color: 'white',
                cursor: 'pointer',
                'font-size': '14px',
                'font-weight': 500,
              }}
            >
              Restore This Version
            </button>
          </div>
        </div>
      </div>
    </Show>
  );
}
