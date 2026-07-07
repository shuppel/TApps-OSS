/**
 * TimeBoxBadge Component
 *
 * Styled badge for work/break type indication.
 * Centralizes the repeated conditional styling pattern.
 *
 * Single Responsibility: Render type-appropriate badge styling.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Badge } from '../../ui/badge';
import { tempoDesign } from '../../theme/tempo-design';

const TYPE_CONFIG = {
  work: { color: tempoDesign.colors.primary, label: 'Focus' },
  'short-break': { color: tempoDesign.colors.frog, label: 'Short Break' },
  'long-break': { color: tempoDesign.colors.frog, label: 'Long Break' },
} as const;

const DEFAULT_CONFIG = { color: tempoDesign.colors.amber[600], label: 'Break' };

export interface TimeBoxBadgeProps {
  type?: string;
  /** Override the default label */
  label?: string;
}

export const TimeBoxBadge = (props: TimeBoxBadgeProps) => {
  const config = () => TYPE_CONFIG[props.type as keyof typeof TYPE_CONFIG] ?? DEFAULT_CONFIG;

  return (
    <Badge
      variant="outline"
      style={{
        'font-weight': tempoDesign.typography.weights.normal,
        'font-size': tempoDesign.typography.sizes.xs,
        padding: '2px 10px',
        'box-shadow': tempoDesign.shadows.sm,
        background: `${config().color}10`,
        color: config().color,
        'border-color': `${config().color}30`,
      }}
    >
      {props.label ?? config().label}
    </Badge>
  );
};
