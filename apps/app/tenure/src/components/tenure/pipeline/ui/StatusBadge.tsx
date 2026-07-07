/**
 * StatusBadge - Pipeline status indicator with liquid styling
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, Show, Switch, Match, mergeProps, createMemo } from 'solid-js';
import { ApplicationStatus, APPLICATION_STATUS_LABELS } from '../../../../schemas/tenure';
import { statusColors, pipelineAnimations } from '../theme/liquid-tenure';
import {
  IconBookmark,
  IconSend,
  IconSearch,
  IconMessage,
  IconStar,
  IconCheck,
  IconX,
  IconChevronRight,
} from './Icons';

interface StatusBadgeProps {
  status: ApplicationStatus;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  style?: JSX.CSSProperties;
}

// Map status to icon components
const StatusIcon: Component<{ status: ApplicationStatus; size: number; color: string }> = (
  props
) => {
  const iconProps = () => ({ size: props.size, color: props.color });

  return (
    <Switch fallback={<IconBookmark {...iconProps()} />}>
      <Match when={props.status === 'saved'}>
        <IconBookmark {...iconProps()} />
      </Match>
      <Match when={props.status === 'applied'}>
        <IconSend {...iconProps()} />
      </Match>
      <Match when={props.status === 'screening'}>
        <IconSearch {...iconProps()} />
      </Match>
      <Match when={props.status === 'interviewing'}>
        <IconMessage {...iconProps()} />
      </Match>
      <Match when={props.status === 'offered'}>
        <IconStar {...iconProps()} />
      </Match>
      <Match when={props.status === 'accepted'}>
        <IconCheck {...iconProps()} />
      </Match>
      <Match when={props.status === 'rejected'}>
        <IconX {...iconProps()} />
      </Match>
      <Match when={props.status === 'withdrawn'}>
        <IconChevronRight {...iconProps()} />
      </Match>
    </Switch>
  );
};

export const StatusBadge: Component<StatusBadgeProps> = (props) => {
  const merged = mergeProps({ size: 'md' as const }, props);

  const sizeStyles = {
    sm: { padding: '2px 8px', fontSize: '10px', gap: '4px', iconSize: 12 },
    md: { padding: '4px 12px', fontSize: '12px', gap: '6px', iconSize: 14 },
    lg: { padding: '6px 16px', fontSize: '14px', gap: '8px', iconSize: 16 },
  };

  const colors = createMemo(() => statusColors[merged.status]);

  const style = (): JSX.CSSProperties => ({
    display: 'inline-flex',
    'align-items': 'center',
    gap: sizeStyles[merged.size].gap,
    padding: sizeStyles[merged.size].padding,
    'font-size': sizeStyles[merged.size].fontSize,
    'font-weight': '600',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'letter-spacing': '0.01em',
    'border-radius': '9999px',
    background: colors().bg,
    border: `1px solid ${colors().border}`,
    color: colors().text,
    transition: `all ${pipelineAnimations.fast} ${pipelineAnimations.flow}`,
    'white-space': 'nowrap',
    ...merged.style,
  });

  return (
    <span style={style()}>
      <StatusIcon
        status={merged.status}
        size={sizeStyles[merged.size].iconSize}
        color={colors().text}
      />
      <Show when={merged.showLabel !== false}>
        <span>{APPLICATION_STATUS_LABELS[merged.status]}</span>
      </Show>
    </span>
  );
};

export default StatusBadge;
