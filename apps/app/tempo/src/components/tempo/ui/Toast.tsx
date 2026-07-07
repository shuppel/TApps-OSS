/**
 * Tempo Toast - Toast notification component
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show } from 'solid-js';
import { CheckCircle, XCircle, Info, X } from 'phosphor-solid';
import { tempoToast, type Toast as ToastData, type ToastType } from './toast-store';
import { tempoDesign } from '../theme/tempo-design';

const getTypeStyles = (type: ToastType) => {
  switch (type) {
    case 'success':
      return { bg: 'rgba(16, 185, 129, 0.15)', border: '#10B981', icon: '#10B981' };
    case 'error':
      return { bg: 'rgba(239, 68, 68, 0.15)', border: '#EF4444', icon: '#EF4444' };
    case 'info':
    default:
      return { bg: 'rgba(94, 106, 210, 0.15)', border: '#5E6AD2', icon: '#5E6AD2' };
  }
};

const getTypeIcon = (type: ToastType) => {
  const size = 20;
  switch (type) {
    case 'success':
      return <CheckCircle size={size} weight="fill" />;
    case 'error':
      return <XCircle size={size} weight="fill" />;
    default:
      return <Info size={size} weight="fill" />;
  }
};

const ToastItem: Component<{ toast: ToastData }> = (props) => {
  const styles = () => getTypeStyles(props.toast.type);

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.md,
        padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.lg}`,
        background: styles().bg,
        border: `1px solid ${styles().border}`,
        'border-radius': tempoDesign.radius.lg,
        'box-shadow': tempoDesign.shadows.lg,
        'min-width': '280px',
        'max-width': '400px',
        animation: 'slideIn 0.2s ease-out',
      }}
    >
      <div style={{ color: styles().icon, 'flex-shrink': 0 }}>{getTypeIcon(props.toast.type)}</div>
      <p
        style={{
          flex: 1,
          margin: 0,
          'font-size': tempoDesign.typography.sizes.sm,
          color: tempoDesign.colors.foreground,
          'line-height': tempoDesign.typography.lineHeights.normal,
        }}
      >
        {props.toast.message}
      </p>
      <Show when={props.toast.action}>
        <button
          onClick={() => {
            props.toast.action?.onClick();
            tempoToast.dismiss(props.toast.id);
          }}
          style={{
            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
            background: 'transparent',
            border: `1px solid ${styles().border}`,
            'border-radius': tempoDesign.radius.md,
            color: styles().icon,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            cursor: 'pointer',
            'white-space': 'nowrap',
            transition: `all ${tempoDesign.transitions.fast}`,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = styles().bg;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
          }}
        >
          {props.toast.action?.label}
        </button>
      </Show>
      <button
        onClick={() => tempoToast.dismiss(props.toast.id)}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: '24px',
          height: '24px',
          background: 'transparent',
          border: 'none',
          'border-radius': tempoDesign.radius.sm,
          cursor: 'pointer',
          color: tempoDesign.colors.mutedForeground,
          'flex-shrink': 0,
        }}
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  );
};

export const TempoToastContainer: Component = () => {
  return (
    <Show when={tempoToast.state.toasts.length > 0}>
      <div
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          'z-index': 9999,
          display: 'flex',
          'flex-direction': 'column',
          gap: tempoDesign.spacing.sm,
        }}
      >
        <style>{`
          @keyframes slideIn {
            from { opacity: 0; transform: translateX(20px); }
            to { opacity: 1; transform: translateX(0); }
          }
        `}</style>
        <For each={tempoToast.state.toasts}>{(toast) => <ToastItem toast={toast} />}</For>
      </div>
    </Show>
  );
};

export { tempoToast };
export default TempoToastContainer;
