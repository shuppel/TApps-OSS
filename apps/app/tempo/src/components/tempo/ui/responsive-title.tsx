/**
 * ResponsiveTitle Component
 *
 * Displays task title with width-responsive truncation.
 * Supports middle truncation (default) or end truncation (ellipsis at end).
 * Shows full text tooltip after 500ms hover delay.
 * Properly handles @[Name](id) mention syntax by converting to display format.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, onCleanup, onMount, Show, JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { tempoDesign } from '../theme/tempo-design';
import { mentionsToPlainText } from '../shared/components/RichText';

export type TruncationMode = 'middle' | 'end';

export interface ResponsiveTitleProps {
  /** The full text content (may include RichText formatting) */
  children: JSX.Element;
  /** Raw text with @[Name](id) syntax for truncation calculation */
  plainText: string;
  /** Truncation mode: 'end' (default) or 'middle' */
  mode?: TruncationMode;
  /** Minimum characters to show when truncating (default: 12). Only used in middle mode. */
  minChars?: number;
  /** Whether to show tooltip on hover (default: true) */
  showTooltip?: boolean;
  /** Container style overrides */
  style?: JSX.CSSProperties;
  /** Additional CSS class */
  class?: string;
}

/** Delay before showing tooltip (ms) */
const TOOLTIP_DELAY = 500;

/** Canvas text measurement cache — reused to avoid garbage collection pressure */
let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx;
  const canvas = document.createElement('canvas');
  measureCtx = canvas.getContext('2d');
  return measureCtx;
}

function measureTextWidth(text: string, font: string): number {
  const ctx = getMeasureContext();
  if (!ctx) return text.length * 7;
  ctx.font = font;
  return ctx.measureText(text).width;
}

function getComputedFont(element: HTMLElement): string {
  const style = window.getComputedStyle(element);
  // e.g. "600 13px 'Geist', 'DM Sans', system-ui, -apple-system, sans-serif"
  return `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

function calculateMiddleTruncate(
  text: string,
  maxWidth: number,
  measure: (s: string) => number
): string {
  const fullWidth = measure(text);
  if (fullWidth <= maxWidth) return text;

  const ellipsis = '...';
  const ellipsisWidth = measure(ellipsis);
  const available = maxWidth - ellipsisWidth;
  if (available <= 0) return ellipsis;

  // Binary search for the largest equal front/back split that fits
  let low = 0;
  let high = Math.ceil(text.length / 2);
  let best = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const front = text.slice(0, mid);
    const back = text.slice(-mid);
    const width = measure(front) + measure(back);

    if (width <= available) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (best === 0) return ellipsis;
  return text.slice(0, best) + ellipsis + text.slice(-best);
}

export const ResponsiveTitle: Component<ResponsiveTitleProps> = (props) => {
  let containerRef: HTMLSpanElement | undefined;
  let hoverTimeout: ReturnType<typeof setTimeout> | undefined;

  const [showTooltip, setShowTooltip] = createSignal(false);
  const [tooltipPos, setTooltipPos] = createSignal({ top: 0, left: 0 });
  const [isTruncated, setIsTruncated] = createSignal(false);
  const [displayText, setDisplayText] = createSignal('');

  // Convert @[Name](id) to @Name for display
  const getDisplayableText = () => mentionsToPlainText(props.plainText);

  const mode = () => props.mode ?? 'end';
  const minChars = () => props.minChars ?? 12;

  const calculateTruncation = () => {
    if (!containerRef) return;

    const displayableText = getDisplayableText();
    const containerWidth = containerRef.offsetWidth;

    if (mode() === 'end') {
      const overflowing = containerRef.scrollWidth > containerWidth + 0.5; // sub-pixel tolerance
      setIsTruncated(overflowing);
      setDisplayText(displayableText); // fallback for tooltips
      return;
    }

    const font = getComputedFont(containerRef);
    const measure = (s: string) => measureTextWidth(s, font);
    const fullWidth = measure(displayableText);

    if (fullWidth <= containerWidth && containerWidth > 0) {
      setDisplayText(displayableText);
      setIsTruncated(false);
      return;
    }

    const truncated = calculateMiddleTruncate(displayableText, containerWidth, measure);
    if (truncated.length < minChars() && displayableText.length > minChars()) {
      const forced = displayableText.slice(0, minChars()) + '...';
      setDisplayText(forced);
      setIsTruncated(true);
      return;
    }

    setDisplayText(truncated);
    setIsTruncated(truncated !== displayableText);
  };

  onMount(() => {
    requestAnimationFrame(() => {
      calculateTruncation();
    });
  });

  createEffect(() => {
    if (!containerRef) return;

    const resizeObserver = new ResizeObserver(() => {
      calculateTruncation();
    });

    resizeObserver.observe(containerRef);

    onCleanup(() => {
      resizeObserver.disconnect();
      if (hoverTimeout) clearTimeout(hoverTimeout);
    });
  });

  createEffect(() => {
    const _ = props.plainText; // track dependency
    if (mode() === 'end') {
      requestAnimationFrame(() => calculateTruncation());
    } else {
      calculateTruncation();
    }
  });

  createEffect(() => {
    const _ = mode(); // track dependency
    calculateTruncation();
  });

  const showTooltipEnabled = () => props.showTooltip !== false;

  const handleMouseEnter = () => {
    if (!showTooltipEnabled() || !isTruncated() || !containerRef) return;

    const rect = containerRef.getBoundingClientRect();
    const posTop = rect.top - 8;
    const posLeft = rect.left + rect.width / 2;

    hoverTimeout = setTimeout(() => {
      setTooltipPos({ top: posTop, left: posLeft });
      setShowTooltip(true);
    }, TOOLTIP_DELAY);
  };

  const handleMouseLeave = () => {
    if (hoverTimeout) {
      clearTimeout(hoverTimeout);
      hoverTimeout = undefined;
    }
    setShowTooltip(false);
  };

  const isEndMode = () => mode() === 'end';

  return (
    <>
      <span
        ref={containerRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        class={props.class}
        style={{
          display: 'block',
          'white-space': 'nowrap',
          overflow: 'hidden',
          'text-overflow': isEndMode() ? 'ellipsis' : 'clip',
          cursor: isTruncated() ? 'default' : 'inherit',
          ...props.style,
        }}
      >
        <Show when={isTruncated() && !isEndMode()} fallback={props.children}>
          {displayText()}
        </Show>
      </span>

      <Show when={showTooltip() && isTruncated()}>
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
              padding: '8px 12px',
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              'max-width': '400px',
              'word-wrap': 'break-word',
              'white-space': 'pre-wrap',
              'box-shadow': tempoDesign.shadows.lg,
              'z-index': '10001',
              'pointer-events': 'none',
            }}
          >
            {getDisplayableText()}
          </div>
        </Portal>
      </Show>
    </>
  );
};

/** @deprecated Use ResponsiveTitle instead */
export const MiddleTruncatedTitle = ResponsiveTitle;

/** @deprecated Use ResponsiveTitleProps instead */
export type MiddleTruncatedTitleProps = ResponsiveTitleProps;

export default ResponsiveTitle;
