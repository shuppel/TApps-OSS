import {
  Component,
  JSX,
  For,
  Show,
  createSignal,
  createMemo,
  onCleanup,
  splitProps,
  mergeProps,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { CaretDown, Check } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectOptionGroup {
  label: string;
  options: SelectOption[];
}

export type SelectOptionsInput = SelectOption[] | SelectOptionGroup[];

/** Type guard to check if options are grouped */
function isGroupedOptions(options: SelectOptionsInput): options is SelectOptionGroup[] {
  return options.length > 0 && 'options' in options[0];
}

/** Flatten grouped options into a flat array with group info */
interface FlattenedOption extends SelectOption {
  groupLabel?: string;
  isGroupStart?: boolean;
}

function flattenOptions(options: SelectOptionsInput): FlattenedOption[] {
  if (!isGroupedOptions(options)) {
    return options;
  }
  const result: FlattenedOption[] = [];
  for (const group of options) {
    for (let i = 0; i < group.options.length; i++) {
      result.push({
        ...group.options[i],
        groupLabel: group.label,
        isGroupStart: i === 0,
      });
    }
  }
  return result;
}

export interface SelectProps {
  /** Current selected value */
  value: string;
  /** Callback when selection changes */
  onChange: (value: string) => void;
  /** Available options - can be flat array or grouped array */
  options: SelectOptionsInput;
  /** Placeholder text when no value selected */
  placeholder?: string;
  /** Whether the select is disabled */
  disabled?: boolean;
  /** Accessible label */
  'aria-label'?: string;
  /** Additional container styles */
  style?: JSX.CSSProperties;
  /** Width of the select */
  width?: string;
}

/**
 * Select - Dark-mode styled dropdown select
 *
 * Replaces native <select> element which has white browser-default styling.
 * Uses Portal for dropdown to escape overflow:hidden containers.
 *
 * Supports both flat options and grouped options (like native <optgroup>).
 *
 * Design principles:
 * - Matches Input component styling (tempoDesign.colors.input border)
 * - Dark background with light text
 * - Focus ring on interaction
 * - Fully controlled dropdown (no browser defaults)
 */
export const Select: Component<SelectProps> = (props) => {
  const merged = mergeProps(
    {
      placeholder: 'Select...',
      disabled: false,
      width: '100%',
    },
    props
  );
  const [local, _rest] = splitProps(merged, [
    'value',
    'onChange',
    'options',
    'placeholder',
    'disabled',
    'aria-label',
    'style',
    'width',
  ]);

  const [isOpen, setIsOpen] = createSignal(false);
  const [triggerRect, setTriggerRect] = createSignal<DOMRect | null>(null);
  const [focusedIndex, setFocusedIndex] = createSignal(-1);
  let triggerRef: HTMLButtonElement | undefined;
  let dropdownRef: HTMLDivElement | undefined;

  // Flatten options for internal use (handles both flat and grouped)
  const flatOptions = createMemo(() => flattenOptions(local.options));

  const selectedOption = () => flatOptions().find((opt) => opt.value === local.value);

  const openDropdown = () => {
    if (local.disabled) return;
    if (triggerRef) {
      setTriggerRect(triggerRef.getBoundingClientRect());
    }
    setIsOpen(true);
    // Set focus to current selection
    const currentIndex = flatOptions().findIndex((opt) => opt.value === local.value);
    setFocusedIndex(currentIndex >= 0 ? currentIndex : 0);
  };

  const closeDropdown = () => {
    setIsOpen(false);
    setFocusedIndex(-1);
    triggerRef?.focus();
  };

  const selectOption = (option: FlattenedOption) => {
    if (option.disabled) return;
    local.onChange(option.value);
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

  // Handle keyboard navigation
  const handleKeyDown = (e: KeyboardEvent) => {
    const opts = flatOptions();
    if (!isOpen()) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    const currentFocused = focusedIndex();

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        closeDropdown();
        break;
      case 'ArrowDown':
        e.preventDefault();
        if (currentFocused < opts.length - 1) {
          let nextIndex = currentFocused + 1;
          while (nextIndex < opts.length && opts[nextIndex].disabled) {
            nextIndex++;
          }
          if (nextIndex < opts.length) {
            setFocusedIndex(nextIndex);
          }
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (currentFocused > 0) {
          let prevIndex = currentFocused - 1;
          while (prevIndex >= 0 && opts[prevIndex].disabled) {
            prevIndex--;
          }
          if (prevIndex >= 0) {
            setFocusedIndex(prevIndex);
          }
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (currentFocused >= 0 && !opts[currentFocused].disabled) {
          selectOption(opts[currentFocused]);
        }
        break;
      case 'Home': {
        e.preventDefault();
        const firstEnabled = opts.findIndex((opt) => !opt.disabled);
        if (firstEnabled >= 0) setFocusedIndex(firstEnabled);
        break;
      }
      case 'End':
        e.preventDefault();
        for (let i = opts.length - 1; i >= 0; i--) {
          if (!opts[i].disabled) {
            setFocusedIndex(i);
            break;
          }
        }
        break;
    }
  };

  // Add/remove click outside listener
  if (typeof document !== 'undefined') {
    document.addEventListener('mousedown', handleClickOutside);
    onCleanup(() => {
      document.removeEventListener('mousedown', handleClickOutside);
    });
  }

  const triggerStyles = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'space-between',
    gap: '8px',
    width: local.width,
    padding: '8px 12px',
    'border-radius': tempoDesign.radius.md,
    border: `1px solid ${isOpen() ? tempoDesign.colors.ring : tempoDesign.colors.input}`,
    background: tempoDesign.colors.background,
    color: selectedOption() ? tempoDesign.colors.foreground : tempoDesign.colors.mutedForeground,
    'font-size': tempoDesign.typography.sizes.sm,
    'font-family': tempoDesign.typography.fontFamily,
    cursor: local.disabled ? 'not-allowed' : 'pointer',
    transition: `all ${tempoDesign.transitions.fast}`,
    outline: 'none',
    'box-shadow': isOpen()
      ? `0 0 0 2px ${tempoDesign.colors.background}, 0 0 0 4px ${tempoDesign.colors.ring}`
      : 'none',
    opacity: local.disabled ? '0.5' : '1',
    ...local.style,
  });

  const dropdownStyles = (): JSX.CSSProperties => {
    const rect = triggerRect();
    if (!rect) return { display: 'none' };

    return {
      position: 'fixed',
      top: `${rect.bottom + 4}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      'max-height': '240px',
      'overflow-y': 'auto',
      background: tempoDesign.colors.card,
      border: `1px solid ${tempoDesign.colors.border}`,
      'border-radius': tempoDesign.radius.md,
      'box-shadow': tempoDesign.shadows.lg,
      'z-index': '10001',
      padding: '4px',
      animation: 'selectDropdownFadeIn 0.15s ease-out',
    };
  };

  const optionStyles = (option: FlattenedOption, index: number): JSX.CSSProperties => {
    const isSelected = option.value === local.value;
    const isFocused = index === focusedIndex();
    const isDisabled = option.disabled;

    return {
      display: 'flex',
      'align-items': 'center',
      'justify-content': 'space-between',
      gap: '8px',
      padding: '8px 12px',
      'border-radius': tempoDesign.radius.sm,
      background: isFocused
        ? tempoDesign.colors.secondary
        : isSelected
          ? `${tempoDesign.colors.primary}15`
          : 'transparent',
      color: isDisabled
        ? tempoDesign.colors.mutedForeground
        : isSelected
          ? tempoDesign.colors.primary
          : tempoDesign.colors.foreground,
      'font-size': tempoDesign.typography.sizes.sm,
      'font-family': tempoDesign.typography.fontFamily,
      cursor: isDisabled ? 'not-allowed' : 'pointer',
      transition: `background ${tempoDesign.transitions.fast}`,
      opacity: isDisabled ? '0.5' : '1',
    };
  };

  const groupLabelStyles = (): JSX.CSSProperties => ({
    padding: '6px 12px 4px',
    'font-size': tempoDesign.typography.sizes.xs,
    'font-weight': tempoDesign.typography.weights.semibold,
    color: tempoDesign.colors.mutedForeground,
    'text-transform': 'uppercase',
    'letter-spacing': '0.05em',
    'user-select': 'none',
  });

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={isOpen()}
        aria-haspopup="listbox"
        aria-label={local['aria-label']}
        disabled={local.disabled}
        style={triggerStyles()}
        onClick={() => (isOpen() ? closeDropdown() : openDropdown())}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          if (!local.disabled && triggerRef) {
            triggerRef.style.borderColor = tempoDesign.colors.ring;
          }
        }}
        onBlur={() => {
          if (!local.disabled && triggerRef && !isOpen()) {
            triggerRef.style.borderColor = tempoDesign.colors.input;
          }
        }}
      >
        <span
          style={{
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
            'white-space': 'nowrap',
          }}
        >
          {selectedOption()?.label || local.placeholder}
        </span>
        <CaretDown
          size={14}
          style={{
            'flex-shrink': '0',
            transform: isOpen() ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: `transform ${tempoDesign.transitions.fast}`,
            color: tempoDesign.colors.mutedForeground,
          }}
        />
      </button>

      <Show when={isOpen()}>
        <Portal>
          <div
            ref={dropdownRef}
            role="listbox"
            aria-label={local['aria-label']}
            style={dropdownStyles()}
          >
            <For each={flatOptions()}>
              {(option, index) => (
                <>
                  {/* Group label - shown only at start of each group */}
                  <Show when={option.isGroupStart && option.groupLabel}>
                    <div style={groupLabelStyles()}>{option.groupLabel}</div>
                  </Show>
                  <div
                    role="option"
                    aria-selected={option.value === local.value}
                    aria-disabled={option.disabled}
                    style={optionStyles(option, index())}
                    onClick={() => selectOption(option)}
                    onMouseEnter={() => !option.disabled && setFocusedIndex(index())}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        'text-overflow': 'ellipsis',
                        'white-space': 'nowrap',
                      }}
                    >
                      {option.label}
                    </span>
                    <Show when={option.value === local.value}>
                      <Check size={14} weight="bold" color={tempoDesign.colors.primary} />
                    </Show>
                  </div>
                </>
              )}
            </For>
          </div>

          {/* Animation keyframes */}
          <style>{`
            @keyframes selectDropdownFadeIn {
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
