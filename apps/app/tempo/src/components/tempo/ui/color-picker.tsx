/**
 * ColorPicker - Compact color selection dropdown
 *
 * A space-efficient color picker that displays the selected color in a small
 * trigger button, opening a dropdown with a color grid when clicked.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, onCleanup, JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Check } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { Grid } from '@shared/ui';

/** Default preset colors for tags, projects, and stages */
export const DEFAULT_PRESET_COLORS = [
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#6B7280',
  '#14B8A6',
  '#F97316',
  '#6366F1',
  '#A855F7',
  '#E11D48',
];

export interface ColorPickerProps {
  /** Current selected color (hex) */
  value: string;
  /** Callback when color changes */
  onChange: (color: string) => void;
  /** Optional custom color palette */
  colors?: string[];
  /** Whether the picker is disabled */
  disabled?: boolean;
  /** Accessible label */
  'aria-label'?: string;
  /** Trigger size: sm = 24px, md = 32px */
  size?: 'sm' | 'md';
  /** Additional trigger styles */
  style?: JSX.CSSProperties;
}

/**
 * Check if a hex color is light (for contrast with check icon)
 */
function isLightColor(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Using relative luminance formula
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}

/**
 * ColorPicker - Dropdown color selector
 *
 * Replaces inline color palette grids with a compact dropdown.
 * Shows selected color as trigger, opens grid on click.
 */
export const ColorPicker: Component<ColorPickerProps> = (props) => {
  const [isOpen, setIsOpen] = createSignal(false);
  const [triggerRect, setTriggerRect] = createSignal<DOMRect | null>(null);
  const [focusedIndex, setFocusedIndex] = createSignal(-1);
  let triggerRef: HTMLButtonElement | undefined;
  let dropdownRef: HTMLDivElement | undefined;

  const colors = () => props.colors ?? DEFAULT_PRESET_COLORS;
  const triggerSize = () => (props.size === 'sm' ? '24px' : '32px');

  const openDropdown = () => {
    if (props.disabled) return;
    if (triggerRef) {
      setTriggerRect(triggerRef.getBoundingClientRect());
    }
    setIsOpen(true);
    // Set focus to current selection
    const currentIndex = colors().indexOf(props.value);
    setFocusedIndex(currentIndex >= 0 ? currentIndex : 0);
  };

  const closeDropdown = () => {
    setIsOpen(false);
    setFocusedIndex(-1);
    triggerRef?.focus();
  };

  const selectColor = (color: string) => {
    props.onChange(color);
    closeDropdown();
  };

  // Handle click outside
  const handleClickOutside = (e: MouseEvent) => {
    if (!isOpen()) return;
    const target = e.target as Node;
    if (triggerRef?.contains(target)) return;
    if (dropdownRef?.contains(target)) return;
    closeDropdown();
  };

  // Handle keyboard navigation (4 columns grid)
  const handleKeyDown = (e: KeyboardEvent) => {
    const colorList = colors();
    const cols = 4;

    if (!isOpen()) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    const current = focusedIndex();

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        closeDropdown();
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (current < colorList.length - 1) {
          setFocusedIndex(current + 1);
        }
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (current > 0) {
          setFocusedIndex(current - 1);
        }
        break;
      case 'ArrowDown':
        e.preventDefault();
        if (current + cols < colorList.length) {
          setFocusedIndex(current + cols);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (current - cols >= 0) {
          setFocusedIndex(current - cols);
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (current >= 0) {
          selectColor(colorList[current]);
        }
        break;
      case 'Home':
        e.preventDefault();
        setFocusedIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setFocusedIndex(colorList.length - 1);
        break;
    }
  };

  // Handle escape key when open
  const handleGlobalKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isOpen()) {
      closeDropdown();
    }
  };

  // Add/remove event listeners
  if (typeof document !== 'undefined') {
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleGlobalKeyDown);
    onCleanup(() => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleGlobalKeyDown);
    });
  }

  const triggerStyles = (): JSX.CSSProperties => {
    // If custom style provides background, use it; otherwise use the color value
    const hasCustomBackground = props.style?.background !== undefined;
    return {
      width: triggerSize(),
      height: triggerSize(),
      background: hasCustomBackground ? undefined : props.value,
      border: `2px solid ${isOpen() ? tempoDesign.colors.ring : tempoDesign.colors.input}`,
      'border-radius': tempoDesign.radius.md,
      cursor: props.disabled ? 'not-allowed' : 'pointer',
      opacity: props.disabled ? '0.5' : '1',
      transition: `border-color ${tempoDesign.transitions.fast}`,
      outline: 'none',
      'flex-shrink': '0',
      ...props.style,
    };
  };

  const dropdownStyles = (): JSX.CSSProperties => {
    const rect = triggerRect();
    if (!rect) return { display: 'none' };

    // Calculate position - prefer below, but flip above if near bottom
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropdownHeight = 120; // Approximate height of dropdown
    const showAbove = spaceBelow < dropdownHeight + 20;

    return {
      position: 'fixed',
      top: showAbove ? 'auto' : `${rect.bottom + 4}px`,
      bottom: showAbove ? `${window.innerHeight - rect.top + 4}px` : 'auto',
      left: `${rect.left}px`,
      background: tempoDesign.colors.card,
      border: `1px solid ${tempoDesign.colors.border}`,
      'border-radius': tempoDesign.radius.lg,
      'box-shadow': tempoDesign.shadows.lg,
      'z-index': '10001',
      padding: tempoDesign.spacing.sm,
      animation: 'colorPickerFadeIn 0.15s ease-out',
    };
  };

  const swatchStyles = (color: string, index: number): JSX.CSSProperties => {
    const isSelected = color === props.value;
    const isFocused = index === focusedIndex();

    return {
      width: '28px',
      height: '28px',
      background: color,
      border: isSelected
        ? `2px solid ${tempoDesign.colors.foreground}`
        : isFocused
          ? `2px solid ${tempoDesign.colors.ring}`
          : '2px solid transparent',
      'border-radius': tempoDesign.radius.md,
      cursor: 'pointer',
      transition: `border-color ${tempoDesign.transitions.fast}`,
      display: 'flex',
      'align-items': 'center',
      'justify-content': 'center',
    };
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={props['aria-label'] ?? 'Select color'}
        aria-haspopup="listbox"
        aria-expanded={isOpen()}
        disabled={props.disabled}
        style={triggerStyles()}
        onClick={() => (isOpen() ? closeDropdown() : openDropdown())}
        onKeyDown={handleKeyDown}
      />

      <Show when={isOpen()}>
        <Portal>
          <div ref={dropdownRef} role="listbox" aria-label="Color options" style={dropdownStyles()}>
            <Grid columns={4} gap="xs">
              <For each={colors()}>
                {(color, index) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={color === props.value}
                    aria-label={`Color ${color}`}
                    style={swatchStyles(color, index())}
                    onClick={() => selectColor(color)}
                    onMouseEnter={() => setFocusedIndex(index())}
                  >
                    <Show when={color === props.value}>
                      <Check
                        size={14}
                        weight="bold"
                        color={isLightColor(color) ? '#000000' : '#FFFFFF'}
                      />
                    </Show>
                  </button>
                )}
              </For>
            </Grid>
          </div>

          {/* Animation keyframes */}
          <style>{`
            @keyframes colorPickerFadeIn {
              from {
                opacity: 0;
                transform: translateY(-4px);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }
          `}</style>
        </Portal>
      </Show>
    </>
  );
};
