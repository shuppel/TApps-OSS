/**
 * Sync Backup & Restore — User-facing data recovery
 *
 * Redesigned with timeline layout, date grouping, app context,
 * change magnitude visualization, and modal confirmation.
 *
 * When rendered inside a specific app (Tenure or Tempo), only
 * backups affecting that app are shown. The app is determined by
 * the parent settings panel — no in-component tab switching.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, onMount, For, Show, createMemo } from 'solid-js';
import {
  HardDrives,
  ArrowCounterClockwise,
  CaretDown,
  CaretUp,
  Check,
  Warning,
  DeviceMobile,
  Briefcase,
  CloudArrowUp,
  Database,
  Clock,
} from 'phosphor-solid';
import { authFetch } from '@shared/auth';
import { logger } from '@shared/auth';
import { useTacoSync } from '@shared/sync';
import { mobileTokens } from '@shared/ui';

const log = logger.create('SyncBackupRestore');

// =============================================================================
// TYPES
// =============================================================================

interface HistoryEntry {
  id: string;
  version: number;
  deviceId: string;
  pushedAt: number;
  sizeBefore: number;
  sizeAfter: number;
  changeSummary?: {
    added?: string[];
    modified?: string[];
    removed?: string[];
  };
  conflictCount: number;
  mergeStrategy?: string;
  errorMessage?: string;
  apps: string[];
}

type AppContext = 'tempo' | 'tenure';
type DateGroup = 'today' | 'yesterday' | 'thisWeek' | 'earlier';

interface SyncBackupRestoreProps {
  /** Which app context this component is rendered in. Determines which backup entries are shown. */
  app: AppContext;
}

// =============================================================================
// DESIGN TOKENS (local for dark-mode consistency within settings panels)
// =============================================================================

const tokens = {
  colors: {
    background: '#0F0F1A',
    surface: '#16162A',
    surfaceHover: '#1E1E3A',
    border: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.12)',
    text: '#E8E6F0',
    textMuted: '#9B96B0',
    textSubtle: '#6B6580',
    tempo: '#60A5FA',
    tempoBg: 'rgba(96,165,250,0.12)',
    tenure: '#8B5CF6',
    tenureBg: 'rgba(139,92,246,0.12)',
    success: '#34D399',
    successBg: 'rgba(52,211,153,0.12)',
    warning: '#FBBF24',
    warningBg: 'rgba(251,191,36,0.12)',
    error: '#F87171',
    errorBg: 'rgba(248,113,113,0.12)',
    timeline: 'rgba(255,255,255,0.06)',
    timelineDot: 'rgba(255,255,255,0.3)',
  },
  spacing: mobileTokens.spacing,
  radii: mobileTokens.radii,
};

// =============================================================================
// HELPERS
// =============================================================================

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeDate(ts: number): DateGroup {
  const now = new Date();
  const d = new Date(ts);
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return 'thisWeek';
  return 'earlier';
}

function groupLabel(group: DateGroup): string {
  switch (group) {
    case 'today':
      return 'Today';
    case 'yesterday':
      return 'Yesterday';
    case 'thisWeek':
      return 'This Week';
    case 'earlier':
      return 'Earlier';
  }
}

function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function getApps(entry: HistoryEntry): string[] {
  if (entry.apps && entry.apps.length > 0) return entry.apps;
  // Fallback: derive from paths
  const apps = new Set<string>();
  const paths = [
    ...(entry.changeSummary?.added || []),
    ...(entry.changeSummary?.modified || []),
    ...(entry.changeSummary?.removed || []),
  ];
  for (const p of paths) {
    if (p.startsWith('tempo.')) apps.add('tempo');
    else if (p.startsWith('tenure.')) apps.add('tenure');
  }
  return Array.from(apps);
}

function getChangeMagnitude(entry: HistoryEntry): { label: string; color: string; width: number } {
  const totalChanges =
    (entry.changeSummary?.added?.length || 0) +
    (entry.changeSummary?.modified?.length || 0) +
    (entry.changeSummary?.removed?.length || 0);

  if (entry.changeSummary?.modified?.includes('RESTORED')) {
    return { label: 'Restored', color: tokens.colors.warning, width: 100 };
  }
  if (totalChanges === 0) {
    return { label: 'Sync', color: tokens.colors.textSubtle, width: 10 };
  }
  if (totalChanges <= 2) {
    return {
      label: `${totalChanges} change${totalChanges > 1 ? 's' : ''}`,
      color: tokens.colors.textMuted,
      width: 25,
    };
  }
  if (totalChanges <= 5) {
    return { label: `${totalChanges} changes`, color: tokens.colors.tempo, width: 50 };
  }
  return { label: `${totalChanges} changes`, color: tokens.colors.tenure, width: 85 };
}

function getDeviceIcon(deviceId: string) {
  return deviceId === 'restore' ? HardDrives : DeviceMobile;
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

const AppBadge: Component<{ app: string }> = (props) => {
  const isTempo = () => props.app === 'tempo';
  return (
    <span
      style={{
        display: 'inline-flex',
        'align-items': 'center',
        gap: '4px',
        padding: '2px 8px',
        'border-radius': '999px',
        'font-size': '11px',
        'font-weight': 600,
        'letter-spacing': '0.02em',
        'text-transform': 'uppercase',
        background: isTempo() ? tokens.colors.tempoBg : tokens.colors.tenureBg,
        color: isTempo() ? tokens.colors.tempo : tokens.colors.tenure,
        border: `1px solid ${isTempo() ? 'rgba(96,165,250,0.2)' : 'rgba(139,92,246,0.2)'}`,
      }}
    >
      <Show when={isTempo()} fallback={<Briefcase size={12} weight="bold" />}>
        <DeviceMobile size={12} weight="bold" />
      </Show>
      {isTempo() ? 'Tempo' : 'Tenure'}
    </span>
  );
};

const RestoreModal: Component<{
  entry: HistoryEntry;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isRestoring: boolean;
}> = (props) => {
  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          'z-index': '9999',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: 'rgba(0,0,0,0.6)',
          'backdrop-filter': 'blur(8px)',
        }}
        onClick={() => props.onClose()}
      >
        <div
          style={{
            'max-width': '420px',
            width: '90%',
            padding: '24px',
            'border-radius': '16px',
            background: tokens.colors.surface,
            border: `1px solid ${tokens.colors.borderStrong}`,
            'box-shadow': '0 24px 48px rgba(0,0,0,0.4)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              'margin-bottom': '16px',
            }}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                'border-radius': '12px',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                background: tokens.colors.warningBg,
                color: tokens.colors.warning,
              }}
            >
              <Warning size={20} weight="bold" />
            </div>
            <div>
              <h3
                style={{
                  margin: 0,
                  'font-size': '16px',
                  'font-weight': 600,
                  color: tokens.colors.text,
                }}
              >
                Restore Backup
              </h3>
              <p style={{ margin: '4px 0 0', 'font-size': '13px', color: tokens.colors.textMuted }}>
                Version {props.entry.version} · {formatDate(props.entry.pushedAt)}
              </p>
            </div>
          </div>

          <p
            style={{
              margin: '0 0 20px',
              'font-size': '14px',
              color: tokens.colors.textMuted,
              'line-height': '1.5',
            }}
          >
            This will overwrite your current data with this backup. All your devices will sync to
            this restored version. This action cannot be undone.
          </p>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={() => props.onClose()}
              disabled={props.isRestoring}
              style={{
                flex: 1,
                padding: '10px 16px',
                'border-radius': '10px',
                border: `1px solid ${tokens.colors.borderStrong}`,
                background: 'transparent',
                color: tokens.colors.textMuted,
                'font-size': '14px',
                'font-weight': 500,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              onClick={() => props.onConfirm()}
              disabled={props.isRestoring}
              style={{
                flex: 1,
                padding: '10px 16px',
                'border-radius': '10px',
                border: 'none',
                background: tokens.colors.tenure,
                color: '#fff',
                'font-size': '14px',
                'font-weight': 600,
                cursor: 'pointer',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                gap: '6px',
              }}
            >
              <Show
                when={props.isRestoring}
                fallback={<ArrowCounterClockwise size={16} weight="bold" />}
              >
                <Clock size={16} weight="bold" class="animate-spin" />
              </Show>
              {props.isRestoring ? 'Restoring...' : 'Restore Backup'}
            </button>
          </div>
        </div>
      </div>
    </Show>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const SyncBackupRestore: Component<SyncBackupRestoreProps> = (props) => {
  const { syncNow } = useTacoSync();
  const [entries, setEntries] = createSignal<HistoryEntry[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [restoringVersion, setRestoringVersion] = createSignal<number | null>(null);
  const [modalEntry, setModalEntry] = createSignal<HistoryEntry | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [successMsg, setSuccessMsg] = createSignal<string | null>(null);
  const [expandedVersions, setExpandedVersions] = createSignal<Set<number>>(new Set());

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = `/api/sync/v2/history?app=${props.app}`;
      const response = await authFetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = (await response.json()) as {
        status: string;
        data?: { versions: HistoryEntry[]; consolidatedCount: number };
      };
      if (result.status === 'success' && result.data) {
        setEntries(result.data.versions);
      } else {
        throw new Error('Failed to load history');
      }
    } catch (err) {
      log.error('Failed to load history:', err);
      setError(err instanceof Error ? err.message : 'Failed to load backups');
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    loadHistory();
  });

  const handleRestore = async (version: number) => {
    setRestoringVersion(version);
    setError(null);
    setSuccessMsg(null);
    try {
      const response = await authFetch('/api/sync/v2/restore', {
        method: 'POST',
        body: JSON.stringify({ version }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error?.message || `HTTP ${response.status}`);
      }
      const result = (await response.json()) as {
        status: string;
        data?: { newVersion: number; restoredVersion: number };
      };
      if (result.status === 'success' && result.data) {
        setSuccessMsg(
          `Restored version ${result.data.restoredVersion} as version ${result.data.newVersion}`
        );
        setModalEntry(null);
        syncNow();
        await loadHistory();
      } else {
        throw new Error('Restore failed');
      }
    } catch (err) {
      log.error('Restore failed:', err);
      setError(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setRestoringVersion(null);
    }
  };

  const toggleExpand = (version: number) => {
    setExpandedVersions((prev) => {
      const next = new Set(prev);
      if (next.has(version)) next.delete(version);
      else next.add(version);
      return next;
    });
  };

  const groupedEntries = createMemo(() => {
    const groups = new Map<DateGroup, HistoryEntry[]>();
    for (const entry of entries()) {
      const group = formatRelativeDate(entry.pushedAt);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)!.push(entry);
    }
    return groups;
  });

  const groupOrder: DateGroup[] = ['today', 'yesterday', 'thisWeek', 'earlier'];

  return (
    <div>
      {/* Header */}
      <div style={{ 'margin-bottom': '20px' }}>
        <div
          style={{ display: 'flex', 'align-items': 'center', gap: '10px', 'margin-bottom': '8px' }}
        >
          <Database size={20} weight="bold" color={tokens.colors.textMuted} />
          <h3
            style={{
              margin: 0,
              'font-size': '16px',
              'font-weight': 600,
              color: tokens.colors.text,
            }}
          >
            Data Backups
          </h3>
        </div>
        <p
          style={{
            margin: 0,
            'font-size': '13px',
            color: tokens.colors.textMuted,
            'line-height': '1.5',
          }}
        >
          We keep backup snapshots of your synced data. If something went wrong, restore a previous
          version. Snapshots consolidate rapid changes to preserve meaningful recovery points.
        </p>
      </div>

      {/* Alerts */}
      <Show when={error()}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            padding: '12px 16px',
            'border-radius': '12px',
            background: tokens.colors.errorBg,
            border: `1px solid ${tokens.colors.errorBg}`,
            color: tokens.colors.error,
            'font-size': '13px',
            'margin-bottom': '16px',
          }}
        >
          <Warning size={16} weight="bold" />
          {error()}
        </div>
      </Show>

      <Show when={successMsg()}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            padding: '12px 16px',
            'border-radius': '12px',
            background: tokens.colors.successBg,
            border: `1px solid ${tokens.colors.successBg}`,
            color: tokens.colors.success,
            'font-size': '13px',
            'margin-bottom': '16px',
          }}
        >
          <Check size={16} weight="bold" />
          {successMsg()}
        </div>
      </Show>

      {/* Loading state */}
      <Show when={loading() && entries().length === 0}>
        <div style={{ padding: '40px 0', 'text-align': 'center', color: tokens.colors.textSubtle }}>
          <CloudArrowUp size={32} style={{ opacity: 0.5, 'margin-bottom': '12px' }} />
          <div style={{ 'font-size': '14px' }}>Loading backup history...</div>
        </div>
      </Show>

      {/* Empty state */}
      <Show when={!loading() && entries().length === 0}>
        <div style={{ padding: '40px 0', 'text-align': 'center', color: tokens.colors.textSubtle }}>
          <HardDrives size={32} style={{ opacity: 0.5, 'margin-bottom': '12px' }} />
          <div style={{ 'font-size': '14px', 'margin-bottom': '4px' }}>No backups available</div>
          <div style={{ 'font-size': '12px' }}>
            Backups are created when your data syncs across devices.
          </div>
        </div>
      </Show>

      {/* Timeline */}
      <div style={{ position: 'relative' }}>
        {/* Vertical timeline line */}
        <div
          style={{
            position: 'absolute',
            left: '15px',
            top: '0',
            bottom: '0',
            width: '2px',
            background: tokens.colors.timeline,
          }}
        />

        <For each={groupOrder}>
          {(group) => {
            const groupEntries = groupedEntries().get(group);
            if (!groupEntries || groupEntries.length === 0) return null;

            return (
              <div style={{ 'margin-bottom': '24px' }}>
                {/* Date group header */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    'margin-bottom': '16px',
                    'margin-left': '4px',
                  }}
                >
                  <div
                    style={{
                      width: '24px',
                      height: '24px',
                      'border-radius': '50%',
                      background: tokens.colors.surfaceHover,
                      border: `2px solid ${tokens.colors.timelineDot}`,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'z-index': 1,
                    }}
                  >
                    <Clock size={12} color={tokens.colors.textSubtle} />
                  </div>
                  <span
                    style={{
                      'font-size': '12px',
                      'font-weight': 600,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.08em',
                      color: tokens.colors.textSubtle,
                    }}
                  >
                    {groupLabel(group)}
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: '1px',
                      background: tokens.colors.border,
                    }}
                  />
                </div>

                {/* Entries in this group */}
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                  <For each={groupEntries}>
                    {(entry) => {
                      const apps = getApps(entry);
                      const mag = getChangeMagnitude(entry);
                      const isExpanded = expandedVersions().has(entry.version);
                      const DeviceIcon = getDeviceIcon(entry.deviceId);

                      return (
                        <div
                          style={{
                            'margin-left': '36px',
                            'border-radius': '12px',
                            background: tokens.colors.surface,
                            border: `1px solid ${tokens.colors.border}`,
                            overflow: 'hidden',
                            transition: 'border-color 0.2s ease',
                          }}
                        >
                          {/* Main card row */}
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '12px',
                              padding: '14px 16px',
                              cursor: 'pointer',
                            }}
                            onClick={() => toggleExpand(entry.version)}
                          >
                            {/* Device icon */}
                            <div
                              style={{
                                width: '36px',
                                height: '36px',
                                'border-radius': '10px',
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'center',
                                background: tokens.colors.background,
                                color: tokens.colors.textMuted,
                                'flex-shrink': 0,
                              }}
                            >
                              <DeviceIcon size={18} />
                            </div>

                            {/* Info */}
                            <div style={{ flex: 1, 'min-width': 0 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '8px',
                                  'margin-bottom': '4px',
                                }}
                              >
                                <span
                                  style={{
                                    'font-size': '14px',
                                    'font-weight': 600,
                                    color: tokens.colors.text,
                                  }}
                                >
                                  {formatTime(entry.pushedAt)}
                                </span>
                                <For each={apps}>{(app) => <AppBadge app={app} />}</For>
                              </div>

                              {/* Change magnitude bar */}
                              <div
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '8px',
                                }}
                              >
                                <div
                                  style={{
                                    width: '60px',
                                    height: '4px',
                                    'border-radius': '2px',
                                    background: tokens.colors.background,
                                    overflow: 'hidden',
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${mag.width}%`,
                                      height: '100%',
                                      'border-radius': '2px',
                                      background: mag.color,
                                      transition: 'width 0.3s ease',
                                    }}
                                  />
                                </div>
                                <span
                                  style={{ 'font-size': '12px', color: tokens.colors.textMuted }}
                                >
                                  {mag.label}
                                </span>
                                <span
                                  style={{ 'font-size': '12px', color: tokens.colors.textSubtle }}
                                >
                                  · {formatBytes(entry.sizeAfter)}
                                </span>
                              </div>
                            </div>

                            {/* Right side: expand + restore */}
                            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setModalEntry(entry);
                                }}
                                disabled={restoringVersion() !== null}
                                style={{
                                  padding: '6px 12px',
                                  'border-radius': '8px',
                                  border: `1px solid ${tokens.colors.tenure}`,
                                  background: 'transparent',
                                  color: tokens.colors.tenure,
                                  'font-size': '12px',
                                  'font-weight': 600,
                                  cursor: 'pointer',
                                  'white-space': 'nowrap',
                                  opacity: restoringVersion() !== null ? 0.5 : 1,
                                }}
                              >
                                Restore
                              </button>
                              <div style={{ color: tokens.colors.textSubtle }}>
                                <Show when={isExpanded} fallback={<CaretDown size={16} />}>
                                  <CaretUp size={16} />
                                </Show>
                              </div>
                            </div>
                          </div>

                          {/* Expanded details */}
                          <Show when={isExpanded}>
                            <div
                              style={{
                                padding: '0 16px 14px 64px',
                                'border-top': `1px solid ${tokens.colors.border}`,
                              }}
                            >
                              <div style={{ 'padding-top': '12px' }}>
                                <div
                                  style={{
                                    'font-size': '12px',
                                    color: tokens.colors.textSubtle,
                                    'margin-bottom': '8px',
                                  }}
                                >
                                  Version {entry.version} · {formatDate(entry.pushedAt)}{' '}
                                  {entry.deviceId !== 'restore' &&
                                    `· Device ${entry.deviceId.slice(0, 8)}`}
                                  {entry.deviceId === 'restore' && '· System Restore'}
                                </div>

                                <Show when={entry.changeSummary}>
                                  <div
                                    style={{
                                      display: 'flex',
                                      'flex-direction': 'column',
                                      gap: '6px',
                                    }}
                                  >
                                    <Show
                                      when={
                                        entry.changeSummary?.added &&
                                        entry.changeSummary.added.length > 0
                                      }
                                    >
                                      <div>
                                        <span
                                          style={{
                                            'font-size': '11px',
                                            'font-weight': 600,
                                            color: tokens.colors.success,
                                            'text-transform': 'uppercase',
                                            'letter-spacing': '0.05em',
                                          }}
                                        >
                                          Added ({entry.changeSummary!.added!.length})
                                        </span>
                                        <div style={{ 'margin-top': '4px' }}>
                                          <For each={entry.changeSummary!.added!.slice(0, 5)}>
                                            {(path) => (
                                              <div
                                                style={{
                                                  'font-size': '12px',
                                                  color: tokens.colors.textMuted,
                                                  'font-family': 'monospace',
                                                  padding: '2px 0',
                                                }}
                                              >
                                                + {path}
                                              </div>
                                            )}
                                          </For>
                                          <Show
                                            when={(entry.changeSummary!.added!.length || 0) > 5}
                                          >
                                            <div
                                              style={{
                                                'font-size': '12px',
                                                color: tokens.colors.textSubtle,
                                              }}
                                            >
                                              ...and {entry.changeSummary!.added!.length - 5} more
                                            </div>
                                          </Show>
                                        </div>
                                      </div>
                                    </Show>

                                    <Show
                                      when={
                                        entry.changeSummary?.modified &&
                                        entry.changeSummary.modified.length > 0
                                      }
                                    >
                                      <div>
                                        <span
                                          style={{
                                            'font-size': '11px',
                                            'font-weight': 600,
                                            color: tokens.colors.tempo,
                                            'text-transform': 'uppercase',
                                            'letter-spacing': '0.05em',
                                          }}
                                        >
                                          Modified ({entry.changeSummary!.modified!.length})
                                        </span>
                                        <div style={{ 'margin-top': '4px' }}>
                                          <For each={entry.changeSummary!.modified!.slice(0, 5)}>
                                            {(path) => (
                                              <div
                                                style={{
                                                  'font-size': '12px',
                                                  color: tokens.colors.textMuted,
                                                  'font-family': 'monospace',
                                                  padding: '2px 0',
                                                }}
                                              >
                                                ~ {path}
                                              </div>
                                            )}
                                          </For>
                                          <Show
                                            when={(entry.changeSummary!.modified!.length || 0) > 5}
                                          >
                                            <div
                                              style={{
                                                'font-size': '12px',
                                                color: tokens.colors.textSubtle,
                                              }}
                                            >
                                              ...and {entry.changeSummary!.modified!.length - 5}{' '}
                                              more
                                            </div>
                                          </Show>
                                        </div>
                                      </div>
                                    </Show>

                                    <Show
                                      when={
                                        entry.changeSummary?.removed &&
                                        entry.changeSummary.removed.length > 0
                                      }
                                    >
                                      <div>
                                        <span
                                          style={{
                                            'font-size': '11px',
                                            'font-weight': 600,
                                            color: tokens.colors.error,
                                            'text-transform': 'uppercase',
                                            'letter-spacing': '0.05em',
                                          }}
                                        >
                                          Removed ({entry.changeSummary!.removed!.length})
                                        </span>
                                      </div>
                                    </Show>
                                  </div>
                                </Show>
                              </div>
                            </div>
                          </Show>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </div>
            );
          }}
        </For>
      </div>

      {/* Restore Modal */}
      <Show when={modalEntry()}>
        <RestoreModal
          entry={modalEntry()!}
          isOpen={!!modalEntry()}
          onClose={() => setModalEntry(null)}
          onConfirm={() => handleRestore(modalEntry()!.version)}
          isRestoring={restoringVersion() === modalEntry()?.version}
        />
      </Show>
    </div>
  );
};

export default SyncBackupRestore;
