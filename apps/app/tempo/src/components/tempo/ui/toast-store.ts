/**
 * Tempo Toast Store - SolidJS reactive store for toast notifications
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createStore } from 'solid-js/store';

export type ToastType = 'info' | 'success' | 'error' | 'loading';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
  action?: ToastAction;
}

interface ToastStoreState {
  toasts: Toast[];
}

const generateId = (): string =>
  `toast-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

const [state, setState] = createStore<ToastStoreState>({ toasts: [] });
const dismissTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const tempoToast = {
  state,

  show: (options: Omit<Toast, 'id'>): string => {
    const id = generateId();
    const toast: Toast = { id, ...options };
    setState('toasts', (toasts) => [...toasts, toast]);

    if (toast.type !== 'loading' && toast.duration && toast.duration > 0) {
      const timer = setTimeout(() => tempoToast.dismiss(id), toast.duration);
      dismissTimers.set(id, timer);
    }
    return id;
  },

  dismiss: (id: string): void => {
    const timer = dismissTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      dismissTimers.delete(id);
    }
    setState('toasts', (toasts) => toasts.filter((t) => t.id !== id));
  },

  dismissAll: (): void => {
    dismissTimers.forEach((timer) => clearTimeout(timer));
    dismissTimers.clear();
    setState('toasts', []);
  },

  // Convenience methods
  success: (message: string, duration = 4000): string =>
    tempoToast.show({ type: 'success', message, duration }),

  error: (message: string, duration = 6000): string =>
    tempoToast.show({ type: 'error', message, duration }),

  info: (message: string, duration = 4000): string =>
    tempoToast.show({ type: 'info', message, duration }),
};

export default tempoToast;
