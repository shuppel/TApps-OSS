/**
 * BrainGateSpotlightOverlay - Spotlight overlay using BrainGate's Burnt Tangerine palette
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import type { WalkthroughSequenceStep } from '../../../lib/onboarding';

interface BrainGateSpotlightOverlayProps {
  step: WalkthroughSequenceStep;
  currentIndex: number;
  totalSteps: number;
  onNext: () => void;
  onBack: () => void;
  onClose: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 8;
const GAP = 12;
const WIDTH = 340;
const ANIM = 250;
const PRIMARY = '#D84727';
const FONT = "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif";

const CSS = `
@keyframes bg-spot-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes bg-spot-slide { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }
@media (prefers-reduced-motion: reduce) { .bg-spot-overlay, .bg-spot-tip { animation: none !important } }
`;

export function BrainGateSpotlightOverlay(props: BrainGateSpotlightOverlayProps) {
  const [rect, setRect] = createSignal<TargetRect | null>(null);
  const [tipPos, setTipPos] = createSignal({ top: 0, left: 0 });
  const [visible, setVisible] = createSignal(false);
  let styleEl: HTMLStyleElement | null = null;

  onMount(() => {
    styleEl = document.createElement('style');
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);
    requestAnimationFrame(() => setVisible(true));
  });
  onCleanup(() => {
    if (styleEl) document.head.removeChild(styleEl);
  });

  function update() {
    const el = document.querySelector(`[data-onboarding-id="${props.step.targetId}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    if (r.top < 0 || r.bottom > window.innerHeight) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      requestAnimationFrame(() => {
        const nr = el.getBoundingClientRect();
        setRect({ top: nr.top, left: nr.left, width: nr.width, height: nr.height });
      });
    }
  }

  function computePos(r: TargetRect) {
    const pos = props.step.position || 'bottom';
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let t = 0,
      l = 0;
    if (pos === 'bottom') {
      t = r.top + r.height + PADDING + GAP;
      l = r.left + r.width / 2 - WIDTH / 2;
    } else if (pos === 'top') {
      t = r.top - PADDING - GAP - 160;
      l = r.left + r.width / 2 - WIDTH / 2;
    } else if (pos === 'left') {
      t = r.top + r.height / 2 - 80;
      l = r.left - PADDING - GAP - WIDTH;
    } else if (pos === 'right') {
      t = r.top + r.height / 2 - 80;
      l = r.left + r.width + PADDING + GAP;
    } else {
      t = r.top + r.height + PADDING + GAP;
      l = r.left + r.width / 2 - WIDTH / 2;
      if (t + 180 > vh) t = r.top - PADDING - GAP - 160;
    }
    l = Math.max(16, Math.min(l, vw - WIDTH - 16));
    t = Math.max(16, Math.min(t, vh - 200));
    return { top: t, left: l };
  }

  createEffect(() => {
    void props.step;
    setTimeout(() => update(), 100);
  });
  createEffect(() => {
    const r = rect();
    if (r) setTipPos(computePos(r));
  });

  onMount(() => {
    const h = () => update();
    window.addEventListener('resize', h);
    window.addEventListener('scroll', h, true);
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') props.onNext();
      else if (e.key === 'ArrowLeft') props.onBack();
    };
    window.addEventListener('keydown', k);
    onCleanup(() => {
      window.removeEventListener('resize', h);
      window.removeEventListener('scroll', h, true);
      window.removeEventListener('keydown', k);
    });
  });

  const first = () => props.currentIndex === 0;
  const last = () => props.currentIndex === props.totalSteps - 1;

  function tooltipContent() {
    return (
      <>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            'margin-bottom': '8px',
          }}
        >
          <span
            style={{
              'font-size': '12px',
              color: PRIMARY,
              'font-weight': '500',
              'font-family': FONT,
            }}
          >
            {props.currentIndex + 1} of {props.totalSteps}
          </span>
          <button
            onClick={props.onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.5)',
              cursor: 'pointer',
              padding: '2px',
              'font-size': '16px',
              'line-height': '1',
            }}
            aria-label="Close tour"
          >
            x
          </button>
        </div>
        <h4
          style={{
            margin: '0 0 4px',
            'font-size': '16px',
            'font-weight': '600',
            color: '#F0F4EF',
            'font-family': FONT,
          }}
        >
          {props.step.title}
        </h4>
        <p
          style={{
            margin: '0 0 24px',
            'font-size': '14px',
            color: 'rgba(240,244,239,0.7)',
            'line-height': '1.6',
            'font-family': FONT,
          }}
        >
          {props.step.description}
        </p>
        <div
          style={{
            display: 'flex',
            gap: '6px',
            'justify-content': 'center',
            'margin-bottom': '16px',
          }}
        >
          <For each={Array.from({ length: props.totalSteps })}>
            {(_, i) => (
              <div
                style={{
                  width: '6px',
                  height: '6px',
                  'border-radius': '50%',
                  background: i() === props.currentIndex ? PRIMARY : 'rgba(255,255,255,0.2)',
                  transition: 'background 150ms ease',
                }}
              />
            )}
          </For>
        </div>
        <div style={{ display: 'flex', gap: '8px', 'justify-content': 'flex-end' }}>
          <Show when={!first()}>
            <button
              onClick={props.onBack}
              style={{
                ...btn(),
                background: 'rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.8)',
              }}
            >
              Back
            </button>
          </Show>
          <button
            onClick={props.onClose}
            style={{ ...btn(), background: 'transparent', color: 'rgba(255,255,255,0.5)' }}
          >
            Skip Tour
          </button>
          <button onClick={props.onNext} style={{ ...btn(), background: PRIMARY, color: 'white' }}>
            {last() ? 'Done' : 'Next'}
          </button>
        </div>
      </>
    );
  }

  const cardStyle = (): Record<string, string> => ({
    width: `${WIDTH}px`,
    background: 'rgba(13, 15, 13, 0.95)',
    border: `1px solid ${PRIMARY}`,
    'border-radius': '12px',
    padding: '24px',
    'box-shadow': `0 0 24px ${PRIMARY}25`,
    'backdrop-filter': 'blur(12px)',
    'pointer-events': 'auto',
    'z-index': '10001',
    animation: `bg-spot-slide ${ANIM}ms ease-out`,
    'font-family': FONT,
  });

  return (
    <Portal>
      <Show when={visible()}>
        <div
          style={{
            position: 'fixed',
            inset: '0',
            'z-index': '10000',
            'pointer-events': 'auto',
            animation: `bg-spot-fade ${ANIM}ms ease-out`,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
        >
          <Show when={rect()}>
            {(r) => (
              <>
                <svg
                  style={{
                    position: 'fixed',
                    inset: '0',
                    width: '100%',
                    height: '100%',
                    'pointer-events': 'none',
                  }}
                >
                  <defs>
                    <mask id="bg-spot-mask">
                      <rect width="100%" height="100%" fill="white" />
                      <rect
                        x={r().left - PADDING}
                        y={r().top - PADDING}
                        width={r().width + PADDING * 2}
                        height={r().height + PADDING * 2}
                        rx="10"
                        fill="black"
                      />
                    </mask>
                  </defs>
                  <rect
                    width="100%"
                    height="100%"
                    fill="rgba(0,0,0,0.7)"
                    mask="url(#bg-spot-mask)"
                  />
                </svg>
                <div
                  style={{
                    position: 'fixed',
                    top: `${r().top - PADDING}px`,
                    left: `${r().left - PADDING}px`,
                    width: `${r().width + PADDING * 2}px`,
                    height: `${r().height + PADDING * 2}px`,
                    border: `2px solid ${PRIMARY}`,
                    'border-radius': '12px',
                    'box-shadow': `0 0 0 4px ${PRIMARY}30, 0 0 24px ${PRIMARY}25`,
                    'pointer-events': 'none',
                    transition: `all ${ANIM}ms ease-out`,
                  }}
                />
              </>
            )}
          </Show>
          <Show when={rect()}>
            <div
              class="bg-spot-tip"
              style={{
                position: 'fixed',
                top: `${tipPos().top}px`,
                left: `${tipPos().left}px`,
                ...cardStyle(),
              }}
            >
              {tooltipContent()}
            </div>
          </Show>
          <Show when={!rect()}>
            <div
              class="bg-spot-tip"
              style={{
                position: 'fixed',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                ...cardStyle(),
              }}
            >
              {tooltipContent()}
            </div>
          </Show>
        </div>
      </Show>
    </Portal>
  );
}

function btn(): Record<string, string> {
  return {
    display: 'inline-flex',
    'align-items': 'center',
    'justify-content': 'center',
    padding: '6px 14px',
    'border-radius': '8px',
    'font-size': '14px',
    'font-weight': '500',
    'font-family': FONT,
    border: 'none',
    cursor: 'pointer',
    transition: 'all 150ms ease',
    'white-space': 'nowrap',
  };
}
