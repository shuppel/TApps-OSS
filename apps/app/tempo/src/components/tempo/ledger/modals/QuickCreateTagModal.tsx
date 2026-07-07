/**
 * Quick Create Tag Modal
 *
 * Lightweight modal for quickly creating a new Composition or Collection
 * with sensible defaults. Just enter a name and go.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createEffect, onCleanup } from 'solid-js';
import { X, Stack, Folder } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { LedgerService } from '../services/ledger.service';
import {
  type TagType,
  type CompositionStage,
  TAG_TYPE_COLORS,
  DEFAULT_COMPOSITION_STAGES,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('QuickCreateTagModal');

export interface QuickCreateTagModalProps {
  isOpen: boolean;
  /** The type of tag to create */
  type: 'composition' | 'collection';
  onClose: () => void;
  /** Called after successful creation with the tag name */
  onCreated: (tagName: string) => void;
}

export const QuickCreateTagModal: Component<QuickCreateTagModalProps> = (props) => {
  const [name, setName] = createSignal('');
  const [isSaving, setIsSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Reset form when modal opens
  createEffect(() => {
    if (props.isOpen) {
      setName('');
      setError(null);
      setIsSaving(false);
    }
  });

  // ESC key handler
  createEffect(() => {
    if (!props.isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        props.onClose();
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleCreate();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
  });

  const validateName = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'Name is required';
    }
    if (trimmed.length > 50) {
      return 'Name must be 50 characters or less';
    }
    // Tag names should be URL-friendly (used in routes)
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-_ ]*$/.test(trimmed)) {
      return 'Name must start with a letter or number and contain only letters, numbers, hyphens, underscores, or spaces';
    }
    return null;
  };

  const handleCreate = async () => {
    const trimmedName = name().trim();
    const validationError = validateName(trimmedName);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // Check if tag already exists
      const existing = await LedgerService.getTagMetadata(trimmedName);
      if (existing) {
        setError(`A tag named "${trimmedName}" already exists`);
        setIsSaving(false);
        return;
      }

      // Build stages for compositions
      let stages: CompositionStage[] | undefined;
      if (props.type === 'composition') {
        stages = DEFAULT_COMPOSITION_STAGES.map((s) => ({
          ...s,
          id: globalThis.crypto.randomUUID(),
        }));
      }

      // Create the tag with sensible defaults
      await LedgerService.upsertTagMetadata({
        name: trimmedName,
        type: props.type as TagType,
        color: TAG_TYPE_COLORS[props.type],
        isArchived: false,
        isPinned: false,
        usageCount: 0,
        // Composition-specific
        stages,
        status: props.type === 'composition' ? 'active' : undefined,
      });

      log.info(`Created ${props.type}: ${trimmedName}`);
      props.onCreated(trimmedName);
    } catch (err) {
      log.error(`Failed to create ${props.type}`, err);
      setError('Failed to create. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const getTypeConfig = () => {
    if (props.type === 'composition') {
      return {
        title: 'New Composition',
        icon: Stack,
        color: TAG_TYPE_COLORS.composition,
        placeholder: 'e.g., product-launch, q1-planning',
        description: 'A composition tracks work through stages like a kanban board.',
      };
    }
    return {
      title: 'New Collection',
      icon: Folder,
      color: TAG_TYPE_COLORS.collection,
      placeholder: 'e.g., design-resources, meeting-notes',
      description: 'A collection groups related entries together.',
    };
  };

  const config = () => getTypeConfig();

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: tempoDesign.spacing.lg,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onClose();
        }}
      >
        <div
          style={{
            width: '100%',
            'max-width': '400px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-create-title"
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  background: `${config().color}20`,
                  'border-radius': tempoDesign.radius.md,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <Show
                  when={props.type === 'composition'}
                  fallback={<Folder size={20} color={config().color} weight="duotone" />}
                >
                  <Stack size={20} color={config().color} weight="duotone" />
                </Show>
              </div>
              <h2
                id="quick-create-title"
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {config().title}
              </h2>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: tempoDesign.spacing.xs,
                color: tempoDesign.colors.mutedForeground,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'border-radius': tempoDesign.radius.md,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div style={{ padding: tempoDesign.spacing.lg }}>
            <p
              style={{
                margin: `0 0 ${tempoDesign.spacing.md}`,
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              {config().description}
            </p>

            <label
              style={{
                display: 'block',
                'margin-bottom': tempoDesign.spacing.sm,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
              }}
            >
              Name
            </label>
            <Input
              type="text"
              value={name()}
              onInput={(e) => {
                setName(e.currentTarget.value);
                setError(null);
              }}
              placeholder={config().placeholder}
              autofocus
              style={{
                width: '100%',
                'margin-bottom': error() ? tempoDesign.spacing.xs : tempoDesign.spacing.lg,
              }}
            />

            {/* Error message */}
            <Show when={error()}>
              <p
                style={{
                  margin: `0 0 ${tempoDesign.spacing.lg}`,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.destructive,
                }}
              >
                {error()}
              </p>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'padding-top': 0,
            }}
          >
            <Button variant="ghost" onClick={props.onClose} disabled={isSaving()}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSaving() || !name().trim()}>
              {isSaving() ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
