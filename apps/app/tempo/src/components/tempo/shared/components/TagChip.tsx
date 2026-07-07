/**
 * TagChip - Reusable tag display component
 *
 * Shows tag with metadata-based styling (color, type icon).
 * Displays acronym for long tag names when available in metadata.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createResource, createSignal, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Tag, Folder, SquaresFour } from 'phosphor-solid';
import { TagService, getTagDisplayName } from '../services/tag.service';
import { TAG_TYPE_COLORS } from '@shared/core';
import { tempoDesign } from '../../theme/tempo-design';

export interface TagChipProps {
  tag: string;
  onRemove?: () => void;
  onClick?: () => void;
  size?: 'sm' | 'md';
  showIcon?: boolean;
  /**
   * Maximum tag length before using acronym (if available).
   * Set to 0 to never use acronym, or a high number to always prefer acronym.
   * Default: 12
   */
  acronymThreshold?: number;
}

export const TagChip: Component<TagChipProps> = (props) => {
  const [metadata] = createResource(() => props.tag, TagService.getTagMetadata);
  const [showTooltip, setShowTooltip] = createSignal(false);
  const [tooltipPos, setTooltipPos] = createSignal({ top: 0, left: 0 });

  const color = () => metadata()?.color || TAG_TYPE_COLORS[metadata()?.type || 'tag'];

  const IconComponent = () => {
    switch (metadata()?.type) {
      case 'composition':
        return SquaresFour;
      case 'collection':
        return Folder;
      default:
        return Tag;
    }
  };

  const size = () => props.size || 'md';
  const showIcon = () => props.showIcon !== false;
  const acronymThreshold = () => props.acronymThreshold ?? 12;

  // Determine display name (acronym or full tag)
  const displayName = () => getTagDisplayName(props.tag, metadata()?.acronym, acronymThreshold());
  const isUsingAcronym = () => displayName() !== props.tag;

  const handleMouseEnter = (e: MouseEvent) => {
    if (!isUsingAcronym()) return;

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    setTooltipPos({
      top: rect.top - 8,
      left: rect.left + rect.width / 2,
    });
    setShowTooltip(true);
  };

  const handleMouseLeave = () => {
    setShowTooltip(false);
  };

  return (
    <>
      <span
        onClick={props.onClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          gap: '4px',
          padding: size() === 'sm' ? '2px 6px' : '4px 8px',
          background: `${color()}35`,
          color: color() === '#6B7280' ? '#9CA3AF' : color(),
          'border-radius': tempoDesign.radius.full,
          'font-size':
            size() === 'sm' ? tempoDesign.typography.sizes.xs : tempoDesign.typography.sizes.sm,
          'font-weight': tempoDesign.typography.weights.medium,
          cursor: props.onClick ? 'pointer' : 'default',
          transition: `all ${tempoDesign.transitions.fast}`,
          'white-space': 'nowrap',
        }}
        onMouseOver={(e) => {
          if (props.onClick) {
            e.currentTarget.style.background = `${color()}45`;
          }
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.background = `${color()}35`;
        }}
      >
        <Show when={showIcon()}>
          {(() => {
            const Icon = IconComponent();
            return <Icon size={size() === 'sm' ? 10 : 12} weight="duotone" />;
          })()}
        </Show>
        {displayName()}
        <Show when={props.onRemove}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              props.onRemove?.();
            }}
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: size() === 'sm' ? '12px' : '14px',
              height: size() === 'sm' ? '12px' : '14px',
              background: 'transparent',
              border: 'none',
              'border-radius': '50%',
              cursor: 'pointer',
              color: 'inherit',
              'font-size': size() === 'sm' ? '10px' : '12px',
              'line-height': '1',
              padding: 0,
              'margin-left': '2px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = `${color()}40`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            ×
          </button>
        </Show>
      </span>

      {/* Tooltip for acronym - shows full tag name */}
      <Show when={showTooltip() && isUsingAcronym()}>
        <Portal mount={document.body}>
          <div
            style={{
              position: 'fixed',
              top: `${tooltipPos().top}px`,
              left: `${tooltipPos().left}px`,
              transform: 'translate(-50%, -100%)',
              background: tempoDesign.colors.card,
              color: tempoDesign.colors.foreground,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.md,
              padding: '6px 10px',
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              'white-space': 'nowrap',
              'box-shadow': tempoDesign.shadows.md,
              'z-index': '10000',
              'pointer-events': 'none',
            }}
          >
            {props.tag}
          </div>
        </Portal>
      </Show>
    </>
  );
};
