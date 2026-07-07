/**
 * Bulk Actions Bar
 *
 * Floating action bar displayed when entries are selected in the Ledger.
 * Provides quick access to bulk operations: add/remove tags, change status, link entries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Tag, TagSimple, Swap, Link as LinkIcon, CheckSquare, X } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { haptics } from '../../../../lib/haptics';
import { TEMPO_BOTTOM_NAV_HEIGHT } from '../../lib/TempoBottomNav';

export interface BulkActionsBarProps {
  /** Number of items selected */
  selectedCount: number;
  /** Total number of items in current view */
  totalCount: number;
  /** Callback to select all items in current view */
  onSelectAll: () => void;
  /** Callback to clear selection */
  onClearSelection: () => void;
  /** Callback to open Add Tags modal */
  onAddTags: () => void;
  /** Callback to open Remove Tags modal */
  onRemoveTags: () => void;
  /** Callback to open Change Status modal */
  onChangeStatus: () => void;
  /** Callback to open Link to Entry modal */
  onLinkToEntry: () => void;
}

export const BulkActionsBar: Component<BulkActionsBarProps> = (props) => {
  const isMobile = useMobile();

  const allSelected = () => props.selectedCount === props.totalCount && props.totalCount > 0;

  // Mobile layout: pill bar sitting just above the bottom nav (68px) with icon+label columns
  const mobileBar = () => (
    <Portal>
      <div
        style={{
          position: 'fixed',
          bottom: TEMPO_BOTTOM_NAV_HEIGHT,
          left: '12px',
          right: '12px',
          display: 'flex',
          'flex-direction': 'column',
          gap: '0',
          background: tempoDesign.colors.card,
          'border-radius': '16px',
          border: `1px solid ${tempoDesign.colors.primary}40`,
          'box-shadow': `0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(94,106,210,0.1)`,
          'backdrop-filter': 'blur(16px)',
          '-webkit-backdrop-filter': 'blur(16px)',
          'z-index': 200,
          overflow: 'hidden',
          animation: 'slideUpBar 0.22s cubic-bezier(0.4,0,0.2,1)',
        }}
        role="toolbar"
        aria-label="Bulk actions"
      >
        {/* Top row: count + select all / clear */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            padding: '10px 16px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            gap: '8px',
          }}
        >
          <CheckSquare size={16} color={tempoDesign.colors.primary} weight="fill" />
          <span
            style={{
              flex: 1,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.selectedCount} selected
          </span>
          <Show
            when={!allSelected()}
            fallback={
              <button
                onClick={() => {
                  haptics.light();
                  props.onClearSelection();
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: tempoDesign.colors.mutedForeground,
                  'font-size': tempoDesign.typography.sizes.xs,
                  cursor: 'pointer',
                  padding: '4px 8px',
                  'border-radius': tempoDesign.radius.sm,
                  '-webkit-tap-highlight-color': 'transparent',
                }}
              >
                Clear
              </button>
            }
          >
            <button
              onClick={() => {
                haptics.light();
                props.onSelectAll();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: tempoDesign.colors.primary,
                'font-size': tempoDesign.typography.sizes.xs,
                'font-weight': tempoDesign.typography.weights.semibold,
                cursor: 'pointer',
                padding: '4px 8px',
                'border-radius': tempoDesign.radius.sm,
                '-webkit-tap-highlight-color': 'transparent',
              }}
            >
              Select all {props.totalCount}
            </button>
          </Show>
        </div>

        {/* Bottom row: action icon buttons */}
        <div
          style={{
            display: 'grid',
            'grid-template-columns': 'repeat(5, 1fr)',
          }}
        >
          <For
            each={
              [
                { icon: Tag, label: 'Add Tag', action: props.onAddTags },
                { icon: TagSimple, label: 'Remove', action: props.onRemoveTags },
                { icon: Swap, label: 'Status', action: props.onChangeStatus },
                { icon: LinkIcon, label: 'Link', action: props.onLinkToEntry },
                { icon: X, label: 'Cancel', action: props.onClearSelection },
              ] as const
            }
          >
            {({ icon: Icon, label, action }) => (
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  action();
                }}
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: '4px',
                  padding: '12px 4px',
                  background: 'transparent',
                  border: 'none',
                  color:
                    label === 'Cancel'
                      ? tempoDesign.colors.mutedForeground
                      : tempoDesign.colors.foreground,
                  cursor: 'pointer',
                  '-webkit-tap-highlight-color': 'transparent',
                  'touch-action': 'manipulation',
                  'min-height': '48px',
                }}
                aria-label={label}
                title={label}
              >
                <Icon size={20} weight="duotone" />
                <span style={{ 'font-size': '10px', 'white-space': 'nowrap' }}>{label}</span>
              </button>
            )}
          </For>
        </div>
      </div>

      <style>{`
        @keyframes slideUpBar {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </Portal>
  );

  // Desktop layout: centered floating pill
  const desktopBar = () => (
    <Portal>
      <div
        style={{
          position: 'fixed',
          bottom: '24px',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          'align-items': 'center',
          gap: '12px',
          padding: '12px 20px',
          background: tempoDesign.colors.card,
          'border-radius': tempoDesign.radius.xl,
          border: `1px solid ${tempoDesign.colors.primary}40`,
          'box-shadow': `0 8px 32px rgba(0,0,0,0.3), 0 0 0 1px rgba(94,106,210,0.1), inset 0 1px 0 rgba(255,255,255,0.05)`,
          'backdrop-filter': 'blur(12px)',
          '-webkit-backdrop-filter': 'blur(12px)',
          'z-index': 100,
          animation: 'slideUp 0.2s ease-out',
        }}
        role="toolbar"
        aria-label="Bulk actions"
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            'padding-right': '12px',
            'border-right': `1px solid ${tempoDesign.colors.border}`,
          }}
        >
          <CheckSquare size={18} color={tempoDesign.colors.primary} weight="fill" />
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
              'white-space': 'nowrap',
            }}
          >
            {props.selectedCount} selected
          </span>
          <Show
            when={!allSelected()}
            fallback={
              <button
                onClick={props.onClearSelection}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  padding: '4px 8px',
                  background: 'transparent',
                  border: 'none',
                  'border-radius': tempoDesign.radius.sm,
                  color: tempoDesign.colors.mutedForeground,
                  'font-size': tempoDesign.typography.sizes.xs,
                  cursor: 'pointer',
                  'white-space': 'nowrap',
                }}
              >
                Clear
              </button>
            }
          >
            <button
              onClick={props.onSelectAll}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '4px',
                padding: '4px 8px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.sm,
                color: tempoDesign.colors.primary,
                'font-size': tempoDesign.typography.sizes.xs,
                cursor: 'pointer',
                'white-space': 'nowrap',
              }}
            >
              Select all {props.totalCount}
            </button>
          </Show>
        </div>

        <div style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
          <For
            each={
              [
                { icon: Tag, label: 'Add Tag', title: 'Add tags', action: props.onAddTags },
                {
                  icon: TagSimple,
                  label: 'Remove Tag',
                  title: 'Remove tags',
                  action: props.onRemoveTags,
                },
                null,
                {
                  icon: Swap,
                  label: 'Status',
                  title: 'Change status',
                  action: props.onChangeStatus,
                },
                null,
                {
                  icon: LinkIcon,
                  label: 'Link',
                  title: 'Link to entry',
                  action: props.onLinkToEntry,
                },
              ] as const
            }
          >
            {(item) => {
              if (!item)
                return (
                  <div
                    style={{
                      width: '1px',
                      height: '24px',
                      background: tempoDesign.colors.border,
                      margin: '0 4px',
                    }}
                  />
                );
              const { icon: Icon, label, title, action } = item;
              return (
                <button
                  onClick={action}
                  title={title}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    background: 'transparent',
                    border: 'none',
                    'border-radius': tempoDesign.radius.md,
                    color: tempoDesign.colors.foreground,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.secondary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <Icon size={16} weight="duotone" />
                  <span>{label}</span>
                </button>
              );
            }}
          </For>
        </div>

        <button
          onClick={props.onClearSelection}
          title="Exit selection mode"
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '28px',
            height: '28px',
            background: 'transparent',
            border: 'none',
            'border-radius': tempoDesign.radius.full,
            color: tempoDesign.colors.mutedForeground,
            cursor: 'pointer',
            'margin-left': '4px',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = tempoDesign.colors.secondary;
            e.currentTarget.style.color = tempoDesign.colors.foreground;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
          }}
          aria-label="Close"
        >
          <X size={16} />
        </button>
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateX(-50%) translateY(20px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `}</style>
    </Portal>
  );

  return (
    <Show when={props.selectedCount > 0}>
      <Show when={isMobile()} fallback={desktopBar()}>
        {mobileBar()}
      </Show>
    </Show>
  );
};
