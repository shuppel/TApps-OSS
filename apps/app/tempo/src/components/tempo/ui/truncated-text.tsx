/**
 * TruncatedText Component
 *
 * Displays text with middle truncation (e.g., "Very long te...ng text")
 * and shows full text in a tooltip on hover.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { tempoDesign } from '../theme/tempo-design';

export interface TruncatedTextProps {
  /** The full text to display */
  text: string;
  /** Maximum number of characters before truncating (default: 20) */
  maxLength?: number;
  /** Additional styles to apply to the container */
  style?: Record<string, string>;
  /** CSS class name */
  class?: string;
}

/**
 * Middle-truncate a string, keeping start and end visible.
 * "Very long example text" with maxLength=16 becomes "Very lo...e text"
 */
function middleTruncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;

  const ellipsis = '...';
  const charsToShow = maxLength - ellipsis.length;
  const frontChars = Math.ceil(charsToShow / 2);
  const backChars = Math.floor(charsToShow / 2);

  return text.slice(0, frontChars) + ellipsis + text.slice(-backChars);
}

export const TruncatedText: Component<TruncatedTextProps> = (props) => {
  const [showTooltip, setShowTooltip] = createSignal(false);
  const [tooltipPosition, setTooltipPosition] = createSignal({ top: 0, left: 0 });
  let containerRef: HTMLSpanElement | undefined;

  const maxLength = () => props.maxLength ?? 20;
  const isTruncated = () => props.text.length > maxLength();
  const displayText = () => (isTruncated() ? middleTruncate(props.text, maxLength()) : props.text);

  const handleMouseEnter = (e: MouseEvent) => {
    if (!isTruncated()) return;

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    setTooltipPosition({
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
        ref={containerRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        class={props.class}
        style={{
          cursor: isTruncated() ? 'help' : 'default',
          ...props.style,
        }}
      >
        {displayText()}
      </span>

      <Show when={showTooltip() && isTruncated()}>
        <Portal mount={document.body}>
          <div
            style={{
              position: 'fixed',
              top: `${tooltipPosition().top}px`,
              left: `${tooltipPosition().left}px`,
              transform: 'translate(-50%, -100%)',
              background: tempoDesign.colors.card,
              color: tempoDesign.colors.foreground,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.md,
              padding: '6px 10px',
              'font-size': '12px',
              'font-weight': '500',
              'white-space': 'nowrap',
              'max-width': '300px',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
              'box-shadow': tempoDesign.shadows.md,
              'z-index': '10000',
              'pointer-events': 'none',
            }}
          >
            {props.text}
          </div>
        </Portal>
      </Show>
    </>
  );
};

export default TruncatedText;
