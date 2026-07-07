/**
 * Check-In Modal (Streamlined)
 *
 * Quick check-in flow with only 2 required fields.
 * Optional fields collapsed by default for speed.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createMemo, JSX } from 'solid-js';
import {
  X,
  CheckCircle,
  XCircle,
  CaretDown,
  CaretRight,
  User,
  MapPin,
  Wrench,
  Buildings,
  CalendarBlank,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerEntry,
  type CheckInCriterion,
  DEFAULT_CHECKIN_TEMPLATES,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('CheckInModal');

export interface CheckInModalProps {
  isOpen: boolean;
  entry: LedgerEntry;
  onClose: () => void;
  onCompleted: () => void;
}

const ENTRY_TYPE_COLORS = {
  person: '#3B82F6',
  place: '#10B981',
  thing: '#F59E0B',
  organization: '#8B5CF6',
  event: '#EC4899',
} as const;

const ENTRY_TYPE_ICONS = {
  person: User,
  place: MapPin,
  thing: Wrench,
  organization: Buildings,
  event: CalendarBlank,
} as const;

// Pill button styles helper
const getPillStyles = (selected: boolean, color?: string): JSX.CSSProperties => ({
  padding: '10px 18px',
  background: selected ? `${color || tempoDesign.colors.primary}20` : tempoDesign.colors.secondary,
  border: `2px solid ${selected ? color || tempoDesign.colors.primary : tempoDesign.colors.border}`,
  'border-radius': tempoDesign.radius.full,
  cursor: 'pointer',
  color: selected ? color || tempoDesign.colors.primary : tempoDesign.colors.secondaryForeground,
  'font-size': '14px',
  'font-weight': '500',
  'font-family': tempoDesign.typography.fontFamily,
  transition: 'all 0.15s ease',
  'white-space': 'nowrap',
  'min-height': '40px',
  display: 'flex',
  'align-items': 'center',
  'justify-content': 'center',
  gap: '6px',
});

export const CheckInModal: Component<CheckInModalProps> = (props) => {
  const [responses, setResponses] = createSignal<Record<string, string | number | boolean>>({});
  const [notes, setNotes] = createSignal('');
  const [showOptional, setShowOptional] = createSignal(false);
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Get template - use entry's custom template or default for type
  const template = createMemo(() => {
    return props.entry.checkInTemplate || DEFAULT_CHECKIN_TEMPLATES[props.entry.type] || [];
  });

  const requiredFields = createMemo(() => template().filter((c) => c.required));
  const optionalFields = createMemo(() => template().filter((c) => !c.required));

  const updateResponse = (criterionId: string, value: string | number | boolean) => {
    setResponses((prev) => ({ ...prev, [criterionId]: value }));
  };

  const allRequiredFilled = createMemo(() => {
    return requiredFields().every((c) => responses()[c.id] !== undefined);
  });

  const handleSubmit = async () => {
    if (!allRequiredFilled()) {
      setError('Please complete the required fields');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Determine if it happened based on the 'happened' response
      const happened = responses()['happened'];
      const occurredValue = happened === true || happened === 'yes' ? 'yes' : 'skipped';

      await LedgerService.logCheckIn({
        entryId: props.entry.id,
        scheduledFor: props.entry.nextCheckIn || new Date().toISOString().split('T')[0],
        occurred: occurredValue,
        responses: responses(),
        notes: notes().trim() || undefined,
      });
      props.onCompleted();
    } catch (err) {
      log.error('Failed to log check-in', err);
      setError('Failed to log check-in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const TypeIcon = () => {
    const Icon = ENTRY_TYPE_ICONS[props.entry.type];
    return <Icon size={18} weight="duotone" color={ENTRY_TYPE_COLORS[props.entry.type]} />;
  };

  // Yes/No button pair component
  const YesNoButtons: Component<{ criterionId: string; currentValue: boolean | undefined }> = (
    btnProps
  ) => (
    <>
      <button
        type="button"
        style={getPillStyles(btnProps.currentValue === true, '#10B981')}
        onClick={() => updateResponse(btnProps.criterionId, true)}
      >
        <CheckCircle size={18} weight={btnProps.currentValue === true ? 'fill' : 'regular'} />
        Yes
      </button>
      <button
        type="button"
        style={getPillStyles(btnProps.currentValue === false, '#EF4444')}
        onClick={() => updateResponse(btnProps.criterionId, false)}
      >
        <XCircle size={18} weight={btnProps.currentValue === false ? 'fill' : 'regular'} />
        No
      </button>
    </>
  );

  // Option button component
  const OptionButton: Component<{
    criterionId: string;
    option: string;
    currentValue: string | number | boolean | undefined;
  }> = (btnProps) => (
    <button
      type="button"
      style={getPillStyles(btnProps.currentValue === btnProps.option)}
      onClick={() => updateResponse(btnProps.criterionId, btnProps.option)}
    >
      {btnProps.option}
    </button>
  );

  // Scale button component
  const ScaleButton: Component<{
    criterionId: string;
    num: number;
    currentValue: string | number | boolean | undefined;
  }> = (btnProps) => (
    <button
      type="button"
      style={getPillStyles(btnProps.currentValue === btnProps.num)}
      onClick={() => updateResponse(btnProps.criterionId, btnProps.num)}
    >
      {btnProps.num}
    </button>
  );

  // Render a criterion based on type
  const renderCriterion = (criterion: CheckInCriterion, compact = false) => {
    const currentValue = () => responses()[criterion.id];

    return (
      <div
        style={{
          display: 'flex',
          'flex-direction': compact ? 'row' : 'column',
          'align-items': compact ? 'center' : 'flex-start',
          gap: compact ? tempoDesign.spacing.md : tempoDesign.spacing.sm,
        }}
      >
        <label
          style={{
            'font-size': '14px',
            'font-weight': '500',
            color: tempoDesign.colors.foreground,
            'min-width': compact ? '110px' : undefined,
            'flex-shrink': 0,
          }}
        >
          {criterion.question}
        </label>

        <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
          <Show when={criterion.type === 'yes-no'}>
            <YesNoButtons criterionId={criterion.id} currentValue={currentValue() as boolean} />
          </Show>

          <Show when={criterion.type === 'options'}>
            <For each={criterion.options || []}>
              {(option) => (
                <OptionButton
                  criterionId={criterion.id}
                  option={option}
                  currentValue={currentValue()}
                />
              )}
            </For>
          </Show>

          <Show when={criterion.type === 'scale-1-5'}>
            <For each={[1, 2, 3, 4, 5]}>
              {(num) => (
                <ScaleButton criterionId={criterion.id} num={num} currentValue={currentValue()} />
              )}
            </For>
          </Show>

          <Show when={criterion.type === 'yes-no-partial'}>
            <button
              type="button"
              style={getPillStyles(currentValue() === 'yes', '#10B981')}
              onClick={() => updateResponse(criterion.id, 'yes')}
            >
              Yes
            </button>
            <button
              type="button"
              style={getPillStyles(currentValue() === 'partial', '#F59E0B')}
              onClick={() => updateResponse(criterion.id, 'partial')}
            >
              Partial
            </button>
            <button
              type="button"
              style={getPillStyles(currentValue() === 'no', '#EF4444')}
              onClick={() => updateResponse(criterion.id, 'no')}
            >
              No
            </button>
          </Show>

          <Show when={criterion.type === 'text'}>
            <textarea
              value={(currentValue() as string) || ''}
              onInput={(e) => updateResponse(criterion.id, e.currentTarget.value)}
              onKeyDown={(e) => {
                // Auto-list: when Enter is pressed after a list item, continue the list
                if (e.key === 'Enter') {
                  const textarea = e.currentTarget;
                  const value = textarea.value;
                  const cursorPos = textarea.selectionStart;
                  const textBeforeCursor = value.substring(0, cursorPos);
                  const lines = textBeforeCursor.split('\n');
                  const currentLine = lines[lines.length - 1];

                  // Check for bullet list (- item)
                  const bulletMatch = currentLine.match(/^(\s*-\s*)/);
                  if (bulletMatch) {
                    if (currentLine.trim() === '-') {
                      e.preventDefault();
                      const newValue =
                        value.substring(0, cursorPos - currentLine.length) +
                        value.substring(cursorPos);
                      updateResponse(criterion.id, newValue);
                      return;
                    }
                    e.preventDefault();
                    const newValue =
                      value.substring(0, cursorPos) + '\n- ' + value.substring(cursorPos);
                    updateResponse(criterion.id, newValue);
                    setTimeout(() => {
                      textarea.selectionStart = textarea.selectionEnd = cursorPos + 3;
                    }, 0);
                    return;
                  }

                  // Check for numbered list (1. item)
                  const numberMatch = currentLine.match(/^(\s*)(\d+)\.\s*/);
                  if (numberMatch) {
                    const indent = numberMatch[1];
                    const num = parseInt(numberMatch[2]);
                    if (currentLine.trim() === `${num}.`) {
                      e.preventDefault();
                      const newValue =
                        value.substring(0, cursorPos - currentLine.length) +
                        value.substring(cursorPos);
                      updateResponse(criterion.id, newValue);
                      return;
                    }
                    e.preventDefault();
                    const nextNum = num + 1;
                    const newValue =
                      value.substring(0, cursorPos) +
                      `\n${indent}${nextNum}. ` +
                      value.substring(cursorPos);
                    updateResponse(criterion.id, newValue);
                    setTimeout(() => {
                      textarea.selectionStart = textarea.selectionEnd =
                        cursorPos + 2 + indent.length + nextNum.toString().length + 2;
                    }, 0);
                    return;
                  }
                }
              }}
              placeholder="Type your takeaways... (use - or 1. for lists)"
              rows={3}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: tempoDesign.colors.background,
                border: `1px solid ${tempoDesign.colors.input}`,
                'border-radius': tempoDesign.radius.md,
                'font-size': '13px',
                'line-height': '1.5',
                color: tempoDesign.colors.foreground,
                outline: 'none',
                resize: 'vertical',
                'min-height': '80px',
                'font-family': tempoDesign.typography.fontFamily,
              }}
            />
          </Show>
        </div>
      </div>
    );
  };

  return (
    <Show when={props.isOpen}>
      {/* Backdrop */}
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
        onKeyDown={(e) => e.key === 'Escape' && props.onClose()}
      >
        {/* Modal */}
        <div
          style={{
            width: '100%',
            'max-width': '440px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
            overflow: 'hidden',
          }}
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header - Compact */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.lg}`,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              background: tempoDesign.colors.secondary,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
              <TypeIcon />
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.base,
                  'font-weight': '600',
                  color: tempoDesign.colors.foreground,
                }}
              >
                {props.entry.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '32px',
                height: '32px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.sm,
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div style={{ padding: tempoDesign.spacing.lg }}>
            {/* Required Fields - Always visible */}
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.xl,
                'margin-bottom': tempoDesign.spacing.lg,
              }}
            >
              <For each={requiredFields()}>{(criterion) => renderCriterion(criterion)}</For>
            </div>

            {/* Optional Fields - Collapsible */}
            <Show when={optionalFields().length > 0}>
              <button
                type="button"
                onClick={() => setShowOptional(!showOptional())}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.xs,
                  padding: `${tempoDesign.spacing.sm} 0`,
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: tempoDesign.colors.mutedForeground,
                  'font-size': '12px',
                  'font-weight': '500',
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                }}
              >
                <Show when={showOptional()} fallback={<CaretRight size={14} />}>
                  <CaretDown size={14} />
                </Show>
                Optional details ({optionalFields().length})
              </button>

              <Show when={showOptional()}>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.lg,
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.secondary,
                    'border-radius': tempoDesign.radius.md,
                    'margin-bottom': tempoDesign.spacing.md,
                  }}
                >
                  <For each={optionalFields()}>
                    {(criterion) => renderCriterion(criterion, true)}
                  </For>
                </div>
              </Show>
            </Show>

            {/* Notes - Compact */}
            <div style={{ 'margin-top': tempoDesign.spacing.sm }}>
              <input
                type="text"
                value={notes()}
                onInput={(e) => setNotes(e.currentTarget.value)}
                placeholder="Quick note (optional)..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: tempoDesign.colors.background,
                  border: `1px solid ${tempoDesign.colors.input}`,
                  'border-radius': tempoDesign.radius.md,
                  'font-size': '13px',
                  color: tempoDesign.colors.foreground,
                  outline: 'none',
                }}
                maxLength={500}
              />
            </div>

            {/* Error */}
            <Show when={error()}>
              <p
                style={{
                  margin: `${tempoDesign.spacing.md} 0 0`,
                  padding: tempoDesign.spacing.sm,
                  background: 'rgba(239, 68, 68, 0.1)',
                  'border-radius': tempoDesign.radius.sm,
                  'font-size': '12px',
                  color: '#EF4444',
                }}
              >
                {error()}
              </p>
            </Show>
          </div>

          {/* Footer - Compact */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.lg}`,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <Button variant="ghost" size="sm" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={handleSubmit}
              disabled={isSubmitting() || !allRequiredFilled()}
            >
              {isSubmitting() ? 'Saving...' : 'Log'}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
