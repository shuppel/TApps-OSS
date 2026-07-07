/**
 * ScrollContainer Component
 *
 * A scrollable container with custom dark mode scrollbar styling.
 * Features a light scrollbar thumb with subtle glow and drop shadow
 * that blends into the modal aesthetic.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { JSX, mergeProps, splitProps } from 'solid-js';

export interface ScrollContainerProps extends JSX.HTMLAttributes<HTMLDivElement> {
  /** Maximum height before scrolling (e.g., '90vh', '300px') */
  maxHeight?: string;
  /** Direction of overflow: 'y' for vertical, 'x' for horizontal, 'both' for both */
  direction?: 'y' | 'x' | 'both';
  /** Whether to show the scrollbar overlay style (blended into modal) */
  blended?: boolean;
}

/**
 * Generates CSS for a dark mode scrollbar with modal-blended aesthetic.
 * The scrollbar appears as a light bar with subtle glow and drop shadow.
 */
const scrollbarStyles = `
  /* Webkit Scrollbar (Chrome, Safari, Edge) */
  .tempo-scroll-dark::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }
  
  .tempo-scroll-dark::-webkit-scrollbar-track {
    background: transparent;
  }
  
  .tempo-scroll-dark::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    box-shadow: 
      0 0 6px rgba(255, 255, 255, 0.1),
      inset 0 0 0 1px rgba(255, 255, 255, 0.05);
  }
  
  .tempo-scroll-dark::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.25);
    box-shadow: 
      0 0 10px rgba(255, 255, 255, 0.15),
      inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  }
  
  /* Firefox Scrollbar */
  .tempo-scroll-dark {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
  }
  
  /* Blended variant - tighter integration with modal */
  .tempo-scroll-blended::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  
  .tempo-scroll-blended::-webkit-scrollbar-thumb {
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.2) 0%,
      rgba(255, 255, 255, 0.12) 100%
    );
    border-radius: 3px;
    box-shadow: 
      0 2px 8px rgba(0, 0, 0, 0.3),
      0 0 12px rgba(255, 255, 255, 0.08),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.05);
  }
  
  .tempo-scroll-blended::-webkit-scrollbar-thumb:hover {
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.3) 0%,
      rgba(255, 255, 255, 0.18) 100%
    );
    box-shadow: 
      0 4px 12px rgba(0, 0, 0, 0.4),
      0 0 16px rgba(255, 255, 255, 0.12),
      inset 0 1px 0 rgba(255, 255, 255, 0.15);
  }
  
  .tempo-scroll-blended {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
  }
`;

/**
 * ScrollContainer - Dark mode scrollable container with custom scrollbar
 *
 * Usage:
 * ```tsx
 * <ScrollContainer maxHeight="90vh" direction="y" blended>
 *   {content}
 * </ScrollContainer>
 * ```
 */
export function ScrollContainer(props: ScrollContainerProps) {
  const merged = mergeProps({ direction: 'y' as const, blended: false }, props);
  const [local, others] = splitProps(merged, [
    'maxHeight',
    'direction',
    'blended',
    'style',
    'children',
    'class',
  ]);

  const getOverflowStyle = (): JSX.CSSProperties => {
    switch (local.direction) {
      case 'x':
        return { 'overflow-x': 'auto', 'overflow-y': 'hidden' };
      case 'both':
        return { overflow: 'auto' };
      case 'y':
      default:
        return { 'overflow-y': 'auto', 'overflow-x': 'hidden' };
    }
  };

  const scrollbarClass = () => (local.blended ? 'tempo-scroll-blended' : 'tempo-scroll-dark');

  return (
    <>
      <style>{scrollbarStyles}</style>
      <div
        {...others}
        class={`${scrollbarClass()} ${local.class || ''}`}
        style={
          (() => {
            const overflow = getOverflowStyle();
            const baseStyles = {
              'overflow-x': overflow['overflow-x'],
              'overflow-y': overflow['overflow-y'],
              overflow: overflow.overflow,
              '-webkit-overflow-scrolling': 'touch' as const,
              'max-height': local.maxHeight,
            };
            const customStyles = local.style || {};
            return Object.assign({}, baseStyles, customStyles);
          })() as JSX.CSSProperties
        }
      >
        {local.children}
      </div>
    </>
  );
}

/**
 * ModalScrollContainer - Pre-configured for modal content areas
 *
 * This is the preferred component for modal scrollable content areas.
 * It applies the blended scrollbar style that integrates seamlessly
 * with the modal aesthetic.
 */
export function ModalScrollContainer(props: Omit<ScrollContainerProps, 'blended' | 'direction'>) {
  return (
    <ScrollContainer {...props} direction="y" blended>
      {props.children}
    </ScrollContainer>
  );
}
