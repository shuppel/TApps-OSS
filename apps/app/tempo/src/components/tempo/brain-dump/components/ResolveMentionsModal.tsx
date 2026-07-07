/**
 * ResolveMentionsModal
 *
 * Modal for resolving @mentions that couldn't be automatically matched to Ledger entries.
 * Allows users to either:
 * - Select from suggested matches (disambiguation)
 * - Create a new Ledger entry
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal } from 'solid-js';
import {
  X,
  User,
  Buildings,
  MapPin,
  CalendarBlank,
  Cube,
  Plus,
  Check,
  Question,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Select } from '../../ui/select';
import { LedgerService } from '../../ledger/services/ledger.service';
import type { UnresolvedMention } from '../types';
import { logger } from '@shared/auth';

const log = logger.create('ResolveMentionsModal');

export interface ResolveMentionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  unresolvedMentions: UnresolvedMention[];
  onResolved: (
    resolvedMentions: Array<{
      originalName: string;
      entryId: string;
      entryName: string;
    }>
  ) => void;
}

type EntryType = 'person' | 'organization' | 'place' | 'thing' | 'event';

const ENTRY_TYPES: { type: EntryType; label: string; icon: typeof User; color: string }[] = [
  { type: 'person', label: 'Person', icon: User, color: tempoDesign.colors.entryTypes.person },
  {
    type: 'organization',
    label: 'Organization',
    icon: Buildings,
    color: tempoDesign.colors.entryTypes.organization,
  },
  {
    type: 'event',
    label: 'Event',
    icon: CalendarBlank,
    color: tempoDesign.colors.entryTypes.event,
  },
  { type: 'place', label: 'Place', icon: MapPin, color: tempoDesign.colors.entryTypes.place },
  { type: 'thing', label: 'Thing', icon: Cube, color: tempoDesign.colors.entryTypes.thing },
];

export const ResolveMentionsModal: Component<ResolveMentionsModalProps> = (props) => {
  const [currentIndex, setCurrentIndex] = createSignal(0);
  const [selectedEntryId, setSelectedEntryId] = createSignal<string | null>(null);
  const [showCreateForm, setShowCreateForm] = createSignal(false);
  const [newEntryName, setNewEntryName] = createSignal('');
  const [newEntryType, setNewEntryType] = createSignal<EntryType>('person');
  const [isCreating, setIsCreating] = createSignal(false);
  const [resolvedMentions, setResolvedMentions] = createSignal<
    Array<{
      originalName: string;
      entryId: string;
      entryName: string;
    }>
  >([]);

  const currentMention = () => props.unresolvedMentions[currentIndex()];
  const hasSuggestions = () => currentMention()?.suggestions.length > 0;
  const isComplete = () => currentIndex() >= props.unresolvedMentions.length;

  const handleSelectSuggestion = async () => {
    const mention = currentMention();
    const selectedId = selectedEntryId();

    if (!mention || !selectedId) return;

    const suggestion = mention.suggestions.find((s) => s.id === selectedId);
    if (!suggestion) return;

    const newResolved = [
      ...resolvedMentions(),
      {
        originalName: mention.originalName,
        entryId: suggestion.id,
        entryName: suggestion.name,
      },
    ];

    setResolvedMentions(newResolved);
    moveToNext();
  };

  const handleCreateEntry = async () => {
    const mention = currentMention();
    const name = newEntryName().trim();

    if (!mention || !name) return;

    setIsCreating(true);
    try {
      const created = await LedgerService.createEntry({
        type: newEntryType(),
        name,
        status: 'active',
      });

      log.info(`Created new Ledger entry for mention: ${name}`);

      const newResolved = [
        ...resolvedMentions(),
        {
          originalName: mention.originalName,
          entryId: created.id,
          entryName: created.name,
        },
      ];

      setResolvedMentions(newResolved);
      moveToNext();
    } catch (error) {
      log.error('Failed to create entry:', error);
    } finally {
      setIsCreating(false);
    }
  };

  const moveToNext = () => {
    setSelectedEntryId(null);
    setShowCreateForm(false);
    setNewEntryName('');
    setCurrentIndex((prev) => prev + 1);
  };

  const handleClose = () => {
    // Reset state
    setCurrentIndex(0);
    setSelectedEntryId(null);
    setShowCreateForm(false);
    setNewEntryName('');
    setResolvedMentions([]);
    props.onClose();
  };

  const handleFinish = () => {
    props.onResolved(resolvedMentions());
    handleClose();
  };

  const getEntryTypeIcon = (type: EntryType) => {
    const found = ENTRY_TYPES.find((e) => e.type === type);
    return found?.icon || User;
  };

  const getEntryTypeColor = (type: EntryType) => {
    const found = ENTRY_TYPES.find((e) => e.type === type);
    return found?.color || tempoDesign.colors.primary;
  };

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          'background-color': 'rgba(0, 0, 0, 0.7)',
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: '20px',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div
          style={{
            background: tempoDesign.colors.card,
            'border-radius': '16px',
            width: '100%',
            'max-width': '500px',
            'max-height': '90vh',
            overflow: 'auto',
            'box-shadow': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: '20px 24px',
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  'font-size': '18px',
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Resolve Mentions
              </h2>
              <Show when={!isComplete()}>
                <p
                  style={{
                    margin: '4px 0 0',
                    'font-size': '13px',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {currentIndex() + 1} of {props.unresolvedMentions.length}
                </p>
              </Show>
            </div>
            <button
              onClick={handleClose}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '8px',
                'border-radius': '8px',
                display: 'flex',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div style={{ padding: '24px' }}>
            <Show
              when={!isComplete()}
              fallback={
                <div style={{ 'text-align': 'center', padding: '20px 0' }}>
                  <div
                    style={{
                      width: '64px',
                      height: '64px',
                      'border-radius': '50%',
                      background: `${tempoDesign.colors.primary}20`,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      margin: '0 auto 16px',
                    }}
                  >
                    <Check size={32} color={tempoDesign.colors.primary} weight="bold" />
                  </div>
                  <h3
                    style={{
                      margin: '0 0 8px',
                      'font-size': '18px',
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    All Mentions Resolved
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      'font-size': '14px',
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    {resolvedMentions().length} mention{resolvedMentions().length === 1 ? '' : 's'}{' '}
                    linked to your Ledger
                  </p>
                </div>
              }
            >
              <Show when={currentMention()}>
                {/* Current mention info */}
                <div
                  style={{
                    background: `${tempoDesign.colors.primary}10`,
                    padding: '16px',
                    'border-radius': '12px',
                    'margin-bottom': '20px',
                  }}
                >
                  <p
                    style={{
                      margin: '0 0 8px',
                      'font-size': '13px',
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Task mention:
                  </p>
                  <p
                    style={{
                      margin: 0,
                      'font-size': '15px',
                      color: tempoDesign.colors.foreground,
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    "@{currentMention()?.originalName}"
                  </p>
                  <p
                    style={{
                      margin: '8px 0 0',
                      'font-size': '12px',
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    in "{currentMention()?.taskTitle}"
                  </p>
                </div>

                {/* Suggestions or create form */}
                <Show
                  when={!showCreateForm()}
                  fallback={
                    <div>
                      <p
                        style={{
                          margin: '0 0 16px',
                          'font-size': '14px',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Create a new Ledger entry for "@{currentMention()?.originalName}":
                      </p>

                      <div style={{ 'margin-bottom': '16px' }}>
                        <label
                          style={{
                            display: 'block',
                            'font-size': '13px',
                            color: tempoDesign.colors.mutedForeground,
                            'margin-bottom': '6px',
                          }}
                        >
                          Entry Name
                        </label>
                        <Input
                          type="text"
                          value={newEntryName()}
                          onInput={(e) => setNewEntryName(e.currentTarget.value)}
                          placeholder="Enter name"
                        />
                      </div>

                      <div style={{ 'margin-bottom': '24px' }}>
                        <label
                          style={{
                            display: 'block',
                            'font-size': '13px',
                            color: tempoDesign.colors.mutedForeground,
                            'margin-bottom': '6px',
                          }}
                        >
                          Entry Type
                        </label>
                        <Select
                          value={newEntryType()}
                          onChange={(v) => setNewEntryType(v as EntryType)}
                          options={ENTRY_TYPES.map((t) => ({ value: t.type, label: t.label }))}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '12px' }}>
                        <Button
                          variant="secondary"
                          onClick={() => setShowCreateForm(false)}
                          style={{ flex: 1 }}
                        >
                          Back
                        </Button>
                        <Button
                          onClick={handleCreateEntry}
                          disabled={!newEntryName().trim() || isCreating()}
                          style={{ flex: 1 }}
                        >
                          {isCreating() ? 'Creating...' : 'Create Entry'}
                        </Button>
                      </div>
                    </div>
                  }
                >
                  <Show
                    when={hasSuggestions()}
                    fallback={
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '12px',
                            padding: '16px',
                            background: tempoDesign.colors.secondary,
                            'border-radius': '12px',
                            'margin-bottom': '20px',
                          }}
                        >
                          <Question size={24} color={tempoDesign.colors.mutedForeground} />
                          <div>
                            <p
                              style={{
                                margin: 0,
                                'font-size': '14px',
                                color: tempoDesign.colors.foreground,
                              }}
                            >
                              No matching entries found
                            </p>
                            <p
                              style={{
                                margin: '4px 0 0',
                                'font-size': '12px',
                                color: tempoDesign.colors.mutedForeground,
                              }}
                            >
                              Create a new Ledger entry for this mention
                            </p>
                          </div>
                        </div>

                        <Button
                          onClick={() => {
                            setNewEntryName(currentMention()?.originalName || '');
                            setShowCreateForm(true);
                          }}
                          style={{ width: '100%' }}
                        >
                          <Plus size={18} />
                          Create New Entry
                        </Button>
                      </div>
                    }
                  >
                    <div>
                      <p
                        style={{
                          margin: '0 0 12px',
                          'font-size': '14px',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Select the correct entry:
                      </p>

                      <div style={{ 'margin-bottom': '20px' }}>
                        <For each={currentMention()?.suggestions}>
                          {(suggestion) => {
                            const Icon = getEntryTypeIcon(suggestion.type);
                            const color = getEntryTypeColor(suggestion.type);
                            return (
                              <button
                                onClick={() => setSelectedEntryId(suggestion.id)}
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '12px',
                                  width: '100%',
                                  padding: '12px',
                                  background:
                                    selectedEntryId() === suggestion.id
                                      ? `${color}20`
                                      : tempoDesign.colors.secondary,
                                  border: `1px solid ${
                                    selectedEntryId() === suggestion.id
                                      ? color
                                      : tempoDesign.colors.border
                                  }`,
                                  'border-radius': '10px',
                                  cursor: 'pointer',
                                  'margin-bottom': '8px',
                                  'text-align': 'left',
                                }}
                              >
                                <div
                                  style={{
                                    width: '32px',
                                    height: '32px',
                                    'border-radius': '8px',
                                    background: `${color}20`,
                                    display: 'flex',
                                    'align-items': 'center',
                                    'justify-content': 'center',
                                  }}
                                >
                                  <Icon size={18} color={color} />
                                </div>
                                <div style={{ flex: 1 }}>
                                  <p
                                    style={{
                                      margin: 0,
                                      'font-size': '14px',
                                      'font-weight': tempoDesign.typography.weights.medium,
                                      color: tempoDesign.colors.foreground,
                                    }}
                                  >
                                    {suggestion.name}
                                  </p>
                                  <p
                                    style={{
                                      margin: '2px 0 0',
                                      'font-size': '12px',
                                      color: tempoDesign.colors.mutedForeground,
                                    }}
                                  >
                                    {suggestion.type}
                                  </p>
                                </div>
                                <Show when={selectedEntryId() === suggestion.id}>
                                  <Check size={20} color={color} weight="bold" />
                                </Show>
                              </button>
                            );
                          }}
                        </For>
                      </div>

                      <div style={{ display: 'flex', gap: '12px' }}>
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setNewEntryName(currentMention()?.originalName || '');
                            setShowCreateForm(true);
                          }}
                          style={{ flex: 1 }}
                        >
                          <Plus size={18} />
                          Create New
                        </Button>
                        <Button
                          onClick={handleSelectSuggestion}
                          disabled={!selectedEntryId()}
                          style={{ flex: 1 }}
                        >
                          Select
                        </Button>
                      </div>
                    </div>
                  </Show>
                </Show>
              </Show>
            </Show>
          </div>

          {/* Footer */}
          <Show when={isComplete()}>
            <div
              style={{
                padding: '16px 24px',
                'border-top': `1px solid ${tempoDesign.colors.border}`,
                display: 'flex',
                'justify-content': 'flex-end',
              }}
            >
              <Button onClick={handleFinish}>Done</Button>
            </div>
          </Show>
        </div>
      </div>
    </Show>
  );
};
