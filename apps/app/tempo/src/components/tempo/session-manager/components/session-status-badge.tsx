/**
 * SessionStatusBadge Component
 *
 * Displays the current session status (Completed, In Progress, Planned).
 * Single Responsibility: Render status-appropriate badge.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Badge } from '../../ui/badge';
import { CheckCircle, Clock, Calendar } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';

export type SessionStatus = 'completed' | 'in-progress' | 'planned';

export interface SessionStatusBadgeProps {
  status: SessionStatus;
}

const STATUS_CONFIG = {
  completed: {
    color: tempoDesign.colors.frog,
    Icon: CheckCircle,
    label: 'Completed',
  },
  'in-progress': {
    color: tempoDesign.colors.primary,
    Icon: Clock,
    label: 'In Progress',
  },
  planned: {
    color: tempoDesign.colors.amber[600],
    Icon: Calendar,
    label: 'Planned',
  },
} as const;

export const SessionStatusBadge = (props: SessionStatusBadgeProps) => {
  const config = () => STATUS_CONFIG[props.status];

  return (
    <Badge
      variant="outline"
      style={{
        background: `${config().color}10`,
        color: config().color,
        'border-color': `${config().color}30`,
        display: 'flex',
        'align-items': 'center',
        gap: '6px',
      }}
    >
      {(() => {
        const Icon = config().Icon;
        return <Icon size={16} />;
      })()}
      {config().label}
    </Badge>
  );
};

/**
 * Helper to determine session status from state
 */
export function getSessionStatus(isComplete: boolean, hasActiveTimeBox: boolean): SessionStatus {
  if (isComplete) return 'completed';
  if (hasActiveTimeBox) return 'in-progress';
  return 'planned';
}
