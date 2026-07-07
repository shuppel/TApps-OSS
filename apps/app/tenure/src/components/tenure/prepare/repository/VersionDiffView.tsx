/**
 * Version Diff View
 *
 * Shows a detailed diff between two resume versions.
 * Includes field-level changes and statistics.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { For, Show } from 'solid-js';
import type { SnapshotDiff, FieldChange } from '@shared/sync';
import type { ResumeVersion } from './resume-repository';

interface VersionDiffViewProps {
  diff: SnapshotDiff;
  fromVersion: ResumeVersion;
  toVersion: ResumeVersion;
  onClose: () => void;
  onRestore: () => void;
}

export function VersionDiffView(props: VersionDiffViewProps) {
  const getChangeIcon = (type: FieldChange['type']) => {
    switch (type) {
      case 'added':
        return '+';
      case 'removed':
        return '-';
      case 'modified':
        return '~';
      default:
        return '?';
    }
  };

  const getChangeColor = (type: FieldChange['type']) => {
    switch (type) {
      case 'added':
        return '#10B981';
      case 'removed':
        return '#EF4444';
      case 'modified':
        return '#F59E0B';
      default:
        return '#6B7280';
    }
  };

  const formatPath = (path: string) => {
    // Simplify common paths for readability
    return path
      .replace(/^masterResume\./, '')
      .replace(/^parsedSections\./, '')
      .replace(/^variants\[(\d+)\]/, 'variant $1')
      .replace(/\./g, ' → ');
  };

  const formatValue = (value: unknown): string => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') {
      if (value.length > 100) {
        return value.slice(0, 100) + '...';
      }
      return value;
    }
    if (Array.isArray(value)) {
      return `[${value.length} items]`;
    }
    if (typeof value === 'object') {
      return JSON.stringify(value).slice(0, 100);
    }
    return String(value);
  };

  return (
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
          'max-width': '800px',
          width: '100%',
          'max-height': '90vh',
          display: 'flex',
          'flex-direction': 'column',
          'box-shadow': '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '24px',
            'border-bottom': '1px solid #E5E7EB',
            'flex-shrink': 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'flex-start',
            }}
          >
            <div>
              <h2
                style={{
                  margin: '0 0 8px 0',
                  'font-size': '20px',
                  'font-weight': 600,
                  color: '#111827',
                }}
              >
                Version Comparison
              </h2>
              <p style={{ margin: 0, color: '#6B7280', 'font-size': '14px' }}>
                Comparing <strong>{props.fromVersion.name}</strong> to{' '}
                <strong>{props.toVersion.name}</strong>
              </p>
            </div>

            <button
              onClick={props.onClose}
              style={{
                padding: '8px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                'font-size': '20px',
                color: '#6B7280',
              }}
            >
              ×
            </button>
          </div>

          {/* Stats */}
          <div
            style={{
              display: 'flex',
              gap: '16px',
              'margin-top': '16px',
            }}
          >
            <div
              style={{
                padding: '8px 16px',
                'border-radius': '8px',
                'background-color': '#D1FAE5',
                color: '#065F46',
                'font-size': '14px',
                'font-weight': 500,
              }}
            >
              {props.diff.stats.additions} added
            </div>
            <div
              style={{
                padding: '8px 16px',
                'border-radius': '8px',
                'background-color': '#FEE2E2',
                color: '#991B1B',
                'font-size': '14px',
                'font-weight': 500,
              }}
            >
              {props.diff.stats.removals} removed
            </div>
            <div
              style={{
                padding: '8px 16px',
                'border-radius': '8px',
                'background-color': '#FEF3C7',
                color: '#92400E',
                'font-size': '14px',
                'font-weight': 500,
              }}
            >
              {props.diff.stats.modifications} modified
            </div>
          </div>
        </div>

        {/* Changes list */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: '16px 24px',
          }}
        >
          <Show
            when={props.diff.changes.length > 0}
            fallback={
              <div
                style={{
                  'text-align': 'center',
                  padding: '48px',
                  color: '#6B7280',
                }}
              >
                <p style={{ 'font-size': '16px', 'margin-bottom': '8px' }}>No changes detected</p>
                <p style={{ 'font-size': '14px' }}>These versions appear to be identical</p>
              </div>
            }
          >
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
              <For each={props.diff.changes}>
                {(change) => (
                  <div
                    style={{
                      padding: '16px',
                      'border-radius': '8px',
                      border: `1px solid ${getChangeColor(change.type)}20`,
                      'background-color': `${getChangeColor(change.type)}08`,
                    }}
                  >
                    {/* Header */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        'margin-bottom': '12px',
                      }}
                    >
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          'border-radius': '4px',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          'background-color': getChangeColor(change.type),
                          color: 'white',
                          'font-size': '14px',
                          'font-weight': 600,
                        }}
                      >
                        {getChangeIcon(change.type)}
                      </span>
                      <span
                        style={{
                          'font-family': 'monospace',
                          'font-size': '13px',
                          color: '#374151',
                        }}
                      >
                        {formatPath(change.path)}
                      </span>
                    </div>

                    {/* Values */}
                    <Show when={change.type === 'modified'}>
                      <div
                        style={{
                          display: 'grid',
                          'grid-template-columns': '1fr 1fr',
                          gap: '12px',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              'font-size': '11px',
                              color: '#6B7280',
                              'margin-bottom': '4px',
                              'text-transform': 'uppercase',
                              'letter-spacing': '0.05em',
                            }}
                          >
                            Before
                          </div>
                          <div
                            style={{
                              padding: '8px',
                              'border-radius': '4px',
                              'background-color': '#FEE2E2',
                              'font-size': '13px',
                              'font-family': 'monospace',
                              color: '#991B1B',
                              'white-space': 'pre-wrap',
                              'word-break': 'break-word',
                            }}
                          >
                            {formatValue(change.oldValue)}
                          </div>
                        </div>

                        <div>
                          <div
                            style={{
                              'font-size': '11px',
                              color: '#6B7280',
                              'margin-bottom': '4px',
                              'text-transform': 'uppercase',
                              'letter-spacing': '0.05em',
                            }}
                          >
                            After
                          </div>
                          <div
                            style={{
                              padding: '8px',
                              'border-radius': '4px',
                              'background-color': '#D1FAE5',
                              'font-size': '13px',
                              'font-family': 'monospace',
                              color: '#065F46',
                              'white-space': 'pre-wrap',
                              'word-break': 'break-word',
                            }}
                          >
                            {formatValue(change.newValue)}
                          </div>
                        </div>
                      </div>
                    </Show>

                    <Show when={change.type === 'added'}>
                      <div>
                        <div
                          style={{
                            'font-size': '11px',
                            color: '#6B7280',
                            'margin-bottom': '4px',
                            'text-transform': 'uppercase',
                            'letter-spacing': '0.05em',
                          }}
                        >
                          New Value
                        </div>
                        <div
                          style={{
                            padding: '8px',
                            'border-radius': '4px',
                            'background-color': '#D1FAE5',
                            'font-size': '13px',
                            'font-family': 'monospace',
                            color: '#065F46',
                            'white-space': 'pre-wrap',
                            'word-break': 'break-word',
                          }}
                        >
                          {formatValue(change.newValue)}
                        </div>
                      </div>
                    </Show>

                    <Show when={change.type === 'removed'}>
                      <div>
                        <div
                          style={{
                            'font-size': '11px',
                            color: '#6B7280',
                            'margin-bottom': '4px',
                            'text-transform': 'uppercase',
                            'letter-spacing': '0.05em',
                          }}
                        >
                          Removed Value
                        </div>
                        <div
                          style={{
                            padding: '8px',
                            'border-radius': '4px',
                            'background-color': '#FEE2E2',
                            'font-size': '13px',
                            'font-family': 'monospace',
                            color: '#991B1B',
                            'white-space': 'pre-wrap',
                            'word-break': 'break-word',
                          }}
                        >
                          {formatValue(change.oldValue)}
                        </div>
                      </div>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            'border-top': '1px solid #E5E7EB',
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
            'flex-shrink': 0,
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
            Close
          </button>

          <button
            onClick={props.onRestore}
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
  );
}
