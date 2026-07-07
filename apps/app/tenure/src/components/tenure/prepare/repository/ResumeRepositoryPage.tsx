/**
 * Resume Repository Page
 *
 * Main UI for the resume version history.
 * Shows version list, diff view, and restore controls.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, Show, For, onMount } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { logger } from '@shared/auth'
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'
import type { ResumeVersion } from './resume-repository';
import {
  createRepositorySignals,
  compareVersions,
  deleteVersion,
  restoreAndCreateVersion,
} from './resume-repository';
import { RestoreVersionModal } from './RestoreVersionModal';
import { VersionDiffView } from './VersionDiffView';

// Simple theme tokens inline
const tokens = {
  colors: {
    text: { primary: '#111827', secondary: '#6B7280' },
    background: { card: '#FFFFFF', secondary: '#F3F4F6' },
    border: '#E5E7EB',
  },
  borderRadius: { sm: '4px', md: '8px' },
};

// Create namespaced logger
const log = logger.create('ResumeRepository');

// ============================================================================
// COMPONENT
// ============================================================================

export function ResumeRepositoryPage() {
  const navigate = useNavigate();
  const { versions, stats, isLoading, error, refresh } = createRepositorySignals();

  // Feature gating
  const [showPaywall, setShowPaywall] = createSignal(false);

  // Selection state
  const [selectedVersion, setSelectedVersion] = createSignal<ResumeVersion | null>(null);
  const [compareVersion, setCompareVersion] = createSignal<ResumeVersion | null>(null);
  const [showDiff, setShowDiff] = createSignal(false);

  // Modal state
  const [showRestoreModal, setShowRestoreModal] = createSignal(false);
  const [restoreTarget, setRestoreTarget] = createSignal<ResumeVersion | null>(null);

  // Diff state
  const [diffData, setDiffData] = createSignal<Awaited<ReturnType<typeof compareVersions>> | null>(
    null
  );

  // Check feature access for premium actions
  const hasPremiumAccess = () => canUseMutation().allowed;

  onMount(() => {
    // Load versions (available to all users)
    refresh();
  });

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleViewDiff = async (version: ResumeVersion) => {
    if (!selectedVersion()) {
      // First selection - set as base
      setSelectedVersion(version);
      return;
    }

    // Second selection - compare
    const base = selectedVersion()!;
    if (base.id === version.id) {
      // Same version clicked - deselect
      setSelectedVersion(null);
      return;
    }

    setCompareVersion(version);

    try {
      const diff = await compareVersions(base.id, version.id);
      setDiffData(diff);
      setShowDiff(true);
    } catch (err) {
      log.error('Failed to compare versions', err);
    }
  };

  const handleRestore = (version: ResumeVersion) => {
    if (!hasPremiumAccess()) {
      setShowPaywall(true);
      return;
    }
    setRestoreTarget(version);
    setShowRestoreModal(true);
  };

  const handleConfirmRestore = async () => {
    const target = restoreTarget();
    if (!target) return;

    try {
      await restoreAndCreateVersion(target.id, `Restored from "${target.name}"`);

      // Navigate to prepare with the restored data
      // The caller (PrepareApp) would need to handle applying the bundle
      log.info('Version restored', { versionId: target.id });

      // Navigate back to prepare
      navigate({ to: '/tenure/prepare' });
    } catch (err) {
      log.error('Failed to restore version', err);
    } finally {
      setShowRestoreModal(false);
      setRestoreTarget(null);
    }
  };

  const handleDelete = async (version: ResumeVersion) => {
    // eslint-disable-next-line no-alert
    if (!confirm(`Delete version "${version.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      await deleteVersion(version.id);
      refresh();
    } catch (err) {
      log.error('Failed to delete version', err);
    }
  };

  const handleCloseDiff = () => {
    setShowDiff(false);
    setDiffData(null);
    setSelectedVersion(null);
    setCompareVersion(null);
  };

  // ============================================================================
  // RENDER HELPERS
  // ============================================================================

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getChangeTypeLabel = (type: ResumeVersion['changeType']) => {
    switch (type) {
      case 'manual':
        return 'Manual Edit';
      case 'mutation':
        return 'AI Mutation';
      case 'import':
        return 'Import';
      case 'restore':
        return 'Restore';
      case 'auto':
        return 'Auto-Save';
      default:
        return 'Unknown';
    }
  };

  const getChangeTypeColor = (type: ResumeVersion['changeType']) => {
    switch (type) {
      case 'mutation':
        return '#8B5CF6'; // Purple
      case 'manual':
        return '#10B981'; // Green
      case 'import':
        return '#3B82F6'; // Blue
      case 'restore':
        return '#F59E0B'; // Amber
      default:
        return '#6B7280'; // Gray
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div
      style={{
        padding: '24px',
        'max-width': '1200px',
        margin: '0 auto',
      }}
    >
      {/* Premium Upsell Banner (for free users) */}
      <Show when={!hasPremiumAccess()}>
        <div
          style={{
            padding: '16px 20px',
            'border-radius': tokens.borderRadius.md,
            background: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
            color: 'white',
            'margin-bottom': '24px',
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
          }}
        >
          <div>
            <div style={{ 'font-weight': 600, 'font-size': '16px', 'margin-bottom': '4px' }}>
              Resume Repository Free Preview
            </div>
            <div style={{ 'font-size': '14px', opacity: 0.9 }}>
              View your version history. Upgrade to Tenure Extras to restore previous versions and
              create manual snapshots.
            </div>
          </div>
          <button
            onClick={() => setShowPaywall(true)}
            style={{
              padding: '10px 20px',
              'border-radius': tokens.borderRadius.md,
              border: 'none',
              background: 'white',
              color: '#8B5CF6',
              cursor: 'pointer',
              'font-size': '14px',
              'font-weight': 600,
            }}
          >
            Upgrade
          </button>
        </div>
      </Show>

      {/* Paywall Modal (for premium actions) */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
      />

      {/* Header */}
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '24px',
        }}
      >
        <div>
          <h1
            style={{
              margin: 0,
              'font-size': '28px',
              'font-weight': 600,
              color: tokens.colors.text.primary,
            }}
          >
            Resume Repository
          </h1>
          <p
            style={{
              margin: '8px 0 0 0',
              color: tokens.colors.text.secondary,
              'font-size': '14px',
            }}
          >
            Version history with full diff comparison and restore
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => navigate({ to: '/tenure/prepare' })}
            style={{
              padding: '10px 20px',
              'border-radius': tokens.borderRadius.md,
              border: `1px solid ${tokens.colors.border}`,
              background: 'transparent',
              color: tokens.colors.text.primary,
              cursor: 'pointer',
              'font-size': '14px',
              'font-weight': 500,
            }}
          >
            Back to Prepare
          </button>

          <Show when={stats()}>
            <div
              style={{
                padding: '8px 16px',
                'border-radius': tokens.borderRadius.md,
                background: tokens.colors.background.secondary,
                color: tokens.colors.text.secondary,
                'font-size': '13px',
              }}
            >
              {stats()?.totalVersions} / {stats()?.maxVersions} versions
            </div>
          </Show>
        </div>
      </div>

      {/* Selection hint */}
      <Show when={selectedVersion() && !showDiff()}>
        <div
          style={{
            padding: '12px 16px',
            'border-radius': tokens.borderRadius.md,
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            color: '#3B82F6',
            'font-size': '14px',
            'margin-bottom': '16px',
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
          }}
        >
          <span>
            Selected base: <strong>{selectedVersion()?.name}</strong> - click another version to
            compare
          </span>
          <button
            onClick={() => setSelectedVersion(null)}
            style={{
              padding: '4px 8px',
              border: 'none',
              background: 'transparent',
              color: '#3B82F6',
              cursor: 'pointer',
              'font-size': '12px',
            }}
          >
            Clear
          </button>
        </div>
      </Show>

      {/* Loading state */}
      <Show when={isLoading()}>
        <div
          style={{
            display: 'flex',
            'justify-content': 'center',
            padding: '48px',
            color: tokens.colors.text.secondary,
          }}
        >
          Loading versions...
        </div>
      </Show>

      {/* Error state */}
      <Show when={error()}>
        <div
          style={{
            padding: '24px',
            'border-radius': tokens.borderRadius.md,
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            color: '#EF4444',
            'margin-bottom': '16px',
          }}
        >
          {error()}
          <button
            onClick={refresh}
            style={{
              'margin-left': '12px',
              padding: '6px 12px',
              border: 'none',
              background: '#EF4444',
              color: 'white',
              'border-radius': tokens.borderRadius.sm,
              cursor: 'pointer',
              'font-size': '12px',
            }}
          >
            Retry
          </button>
        </div>
      </Show>

      {/* Version list */}
      <Show when={!isLoading() && !error()}>
        <Show
          when={versions().length > 0}
          fallback={
            <div
              style={{
                padding: '48px',
                'text-align': 'center',
                color: tokens.colors.text.secondary,
              }}
            >
              <p>No versions yet.</p>
              <p style={{ 'font-size': '14px', 'margin-top': '8px' }}>
                Versions are created automatically when you edit your resume or run AI mutations.
              </p>
            </div>
          }
        >
          <div
            style={{
              display: 'grid',
              gap: '12px',
            }}
          >
            <For each={versions()}>
              {(version) => (
                <div
                  onClick={() => handleViewDiff(version)}
                  style={{
                    padding: '16px',
                    'border-radius': tokens.borderRadius.md,
                    background:
                      selectedVersion()?.id === version.id
                        ? 'rgba(59, 130, 246, 0.05)'
                        : tokens.colors.background.card,
                    border: `1px solid ${
                      selectedVersion()?.id === version.id ? '#3B82F6' : tokens.colors.border
                    }`,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    'align-items': 'center',
                    gap: '16px',
                  }}
                >
                  {/* Version number / indicator */}
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      'border-radius': '50%',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      background: getChangeTypeColor(version.changeType),
                      color: 'white',
                      'font-size': '12px',
                      'font-weight': 600,
                      'flex-shrink': 0,
                    }}
                  >
                    {version.changeType === 'mutation' ? 'AI' : version.changeType[0].toUpperCase()}
                  </div>

                  {/* Version info */}
                  <div style={{ flex: 1 }}>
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
                          'font-weight': 600,
                          color: tokens.colors.text.primary,
                          'font-size': '16px',
                        }}
                      >
                        {version.name}
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          'border-radius': '12px',
                          background: getChangeTypeColor(version.changeType),
                          color: 'white',
                          'font-size': '11px',
                          'font-weight': 500,
                        }}
                      >
                        {getChangeTypeLabel(version.changeType)}
                      </span>
                      <Show when={version.tags?.includes('restore-point')}>
                        <span
                          style={{
                            padding: '2px 8px',
                            'border-radius': '12px',
                            background: '#F59E0B',
                            color: 'white',
                            'font-size': '11px',
                            'font-weight': 500,
                          }}
                        >
                          Restore Point
                        </span>
                      </Show>
                    </div>

                    <div
                      style={{
                        color: tokens.colors.text.secondary,
                        'font-size': '13px',
                        display: 'flex',
                        gap: '16px',
                      }}
                    >
                      <span>
                        {formatDate(version.createdAt)} at {formatTime(version.createdAt)}
                      </span>
                      <span>{version.variantCount} variants</span>
                      <span>{version.experienceCount} experiences</span>
                    </div>

                    <Show when={version.description}>
                      <p
                        style={{
                          margin: '8px 0 0 0',
                          color: tokens.colors.text.secondary,
                          'font-size': '13px',
                          'font-style': 'italic',
                        }}
                      >
                        {version.description}
                      </p>
                    </Show>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRestore(version);
                      }}
                      style={{
                        padding: '8px 16px',
                        'border-radius': tokens.borderRadius.md,
                        border: `1px solid ${hasPremiumAccess() ? tokens.colors.border : '#8B5CF6'}`,
                        background: hasPremiumAccess() ? 'transparent' : 'rgba(139, 92, 246, 0.1)',
                        color: hasPremiumAccess() ? tokens.colors.text.primary : '#8B5CF6',
                        cursor: 'pointer',
                        'font-size': '13px',
                        'font-weight': 500,
                        display: 'flex',
                        'align-items': 'center',
                        gap: '6px',
                      }}
                    >
                      <Show when={!hasPremiumAccess()}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C9.243 2 7 4.243 7 7v3H5v12h14V10h-2V7c0-2.757-2.243-5-5-5zm0 2c1.654 0 3 1.346 3 3v3H9V7c0-1.654 1.346-3 3-3zm-5 8h10v8H7v-8z" />
                        </svg>
                      </Show>
                      Restore
                    </button>

                    <Show when={hasPremiumAccess()}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(version);
                        }}
                        style={{
                          padding: '8px',
                          'border-radius': tokens.borderRadius.md,
                          border: `1px solid ${tokens.colors.border}`,
                          background: 'transparent',
                          color: '#EF4444',
                          cursor: 'pointer',
                          'font-size': '13px',
                        }}
                      >
                        ×
                      </button>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>
        </Show>
      </Show>

      {/* Diff View Modal */}
      <Show when={showDiff() && diffData()}>
        <VersionDiffView
          diff={diffData()!}
          fromVersion={selectedVersion()!}
          toVersion={compareVersion()!}
          onClose={handleCloseDiff}
          onRestore={() => handleRestore(compareVersion()!)}
        />
      </Show>

      {/* Restore Modal */}
      <RestoreVersionModal
        isOpen={showRestoreModal()}
        onClose={() => {
          setShowRestoreModal(false);
          setRestoreTarget(null);
        }}
        onConfirm={handleConfirmRestore}
        version={restoreTarget()}
      />
    </div>
  );
}
