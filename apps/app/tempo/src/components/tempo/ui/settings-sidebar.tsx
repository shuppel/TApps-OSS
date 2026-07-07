import {
  Component,
  createSignal,
  Show,
  createEffect,
  onCleanup,
  For,
  createMemo,
  JSX,
} from 'solid-js';
import {
  X,
  Warning,
  Check,
  Star,
  CloudArrowUp,
  Sliders,
  ListBullets,
  Lightbulb,
  ArrowCounterClockwise,
  Queue,
} from 'phosphor-solid';
import { useMobile } from '../../tenure/lib/use-mobile';
import { Button } from './button';
import { Input } from './input';
import { tempoDesign } from '../theme/tempo-design';
import { ApiConfigService, type ApiKeyMode } from '../services/api-config.service';
import {
  TempoSettingsService,
  type TempoTab,
  type SessionFilterDefault,
  type FrogTimeOfDay,
} from '../services/tempo-settings.service';
import type { SuggestionStrategy } from '../queue/types';
import type { TaskPriority } from '../lib/types';
import { canUseTempoAI, canUseTempoSync, isTempoCreateEnabled } from '@shared/auth';
import { useTempoSync } from '@shared/sync';
import { subscribeToTempoSync } from '@shared/sync';
import {
  SyncConflictModal,
  SyncErrorMessage,
  SyncSpaceIcon,
  SyncBackupRestore,
} from '../../common/sync';
import { TempoOnboardingService } from '../onboarding/tempo-onboarding.service';
import { applyProductPrioritization } from '../queue/queue-reorganize';

interface SettingsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
}

export const SettingsSidebar: Component<SettingsSidebarProps> = (props) => {
  // Swipe to close state
  let touchStartX = 0;
  let touchCurrentX = 0;
  let isDragging = false;
  const SWIPE_THRESHOLD = 100;

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX = e.touches[0].clientX;
    touchCurrentX = touchStartX;
    isDragging = true;
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isDragging) return;
    touchCurrentX = e.touches[0].clientX;

    const dragDistance = touchCurrentX - touchStartX;
    const sidebar = e.currentTarget as HTMLElement;

    // Only allow dragging to the right (closing direction)
    if (dragDistance > 0) {
      sidebar.style.transform = `translateX(${dragDistance}px)`;
    }
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (!isDragging) return;
    isDragging = false;

    const sidebar = e.currentTarget as HTMLElement;
    const dragDistance = touchCurrentX - touchStartX;

    // Close if swiped far enough
    if (dragDistance > SWIPE_THRESHOLD) {
      handleClose();
    } else {
      // Reset position with animation
      sidebar.style.transition = 'transform 0.2s ease-out';
      sidebar.style.transform = 'translateX(0)';
      setTimeout(() => {
        sidebar.style.transition = '';
      }, 200);
    }
  };

  const isMobile = useMobile();
  const initialConfig = ApiConfigService.getConfig();
  const [apiKeyMode, setApiKeyMode] = createSignal<ApiKeyMode>(initialConfig.apiKeyMode);
  const [apiKey, setApiKey] = createSignal(initialConfig.claudeApiKey || '');
  const [error, setError] = createSignal<string | null>(null);
  const [success, setSuccess] = createSignal(false);
  const [isSaving, setIsSaving] = createSignal(false);
  const [showSecurityWarning, setShowSecurityWarning] = createSignal(false);
  const [isViewRisksHovering, setIsViewRisksHovering] = createSignal(false);

  // App Preferences
  const [defaultTab, setDefaultTab] = createSignal<TempoTab>(TempoSettingsService.getDefaultTab());
  const [defaultSessionFilter, setDefaultSessionFilter] = createSignal<SessionFilterDefault>(
    TempoSettingsService.getDefaultSessionFilter()
  );
  const [defaultQueueStrategy, setDefaultQueueStrategy] = createSignal<SuggestionStrategy>(
    TempoSettingsService.getDefaultQueueStrategy()
  );

  // Task Defaults
  const [defaultTaskPriority, setDefaultTaskPriority] = createSignal<TaskPriority>(
    TempoSettingsService.getDefaultTaskPriority()
  );
  const [defaultTaskDuration, setDefaultTaskDuration] = createSignal(
    TempoSettingsService.getDefaultTaskDuration()
  );
  const [frogTimeOfDay, setFrogTimeOfDay] = createSignal<FrogTimeOfDay>(
    TempoSettingsService.getFrogTimeOfDay()
  );
  const [maxFrogsPerDay, setMaxFrogsPerDay] = createSignal(
    TempoSettingsService.getMaxFrogsPerDay()
  );
  const [autoScheduleNewTasks, setAutoScheduleNewTasks] = createSignal(
    TempoSettingsService.isAutoScheduleEnabled()
  );

  // Onboarding state
  const [tipsEnabled, setTipsEnabled] = createSignal(TempoOnboardingService.isActive());

  // Queue reorganization state
  const [isReorganizing, setIsReorganizing] = createSignal(false);
  const [reorganizeResult, setReorganizeResult] = createSignal<{
    success: boolean;
    updatedByProject: Record<string, number>;
    totalUpdated: number;
    errors: string[];
  } | null>(null);

  // Section header component
  const SectionHeader: Component<{ icon: JSX.Element; title: string }> = (sectionProps) => (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '8px',
        'margin-bottom': '16px',
        'padding-bottom': '8px',
        'border-bottom': `1px solid ${tempoDesign.colors.border}`,
      }}
    >
      {sectionProps.icon}
      <h3
        style={{
          margin: 0,
          'font-size': tempoDesign.typography.sizes.base,
          'font-weight': tempoDesign.typography.weights.semibold,
          color: tempoDesign.colors.foreground,
        }}
      >
        {sectionProps.title}
      </h3>
    </div>
  );

  // Setting row component
  const SettingRow: Component<{ label: string; description?: string; children: JSX.Element }> = (
    rowProps
  ) => (
    <div style={{ 'margin-bottom': '16px' }}>
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': rowProps.description ? '4px' : '8px',
        }}
      >
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
          }}
        >
          {rowProps.label}
        </span>
      </div>
      <Show when={rowProps.description}>
        <p
          style={{
            margin: '0 0 8px 0',
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {rowProps.description}
        </p>
      </Show>
      {rowProps.children}
    </div>
  );

  // Button group for multi-option selections
  const ButtonGroup: Component<{
    options: { value: string; label: string }[];
    selected: string;
    onChange: (value: string) => void;
  }> = (groupProps) => (
    <div style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap' }}>
      <For each={groupProps.options}>
        {(option) => (
          <button
            onClick={() => groupProps.onChange(option.value)}
            style={{
              flex: 1,
              'min-width': '70px',
              padding: '8px 12px',
              background:
                groupProps.selected === option.value
                  ? tempoDesign.colors.primary
                  : tempoDesign.colors.secondary,
              border:
                groupProps.selected === option.value
                  ? `2px solid ${tempoDesign.colors.primary}`
                  : `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.md,
              color:
                groupProps.selected === option.value
                  ? tempoDesign.colors.primaryForeground
                  : tempoDesign.colors.foreground,
              'font-family': tempoDesign.typography.fontFamily,
              'font-size': tempoDesign.typography.sizes.xs,
              'font-weight':
                groupProps.selected === option.value
                  ? tempoDesign.typography.weights.semibold
                  : tempoDesign.typography.weights.normal,
              cursor: 'pointer',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );

  // Toggle switch component
  const ToggleSwitch: Component<{ checked: boolean; onChange: (checked: boolean) => void }> = (
    toggleProps
  ) => (
    <button
      onClick={() => toggleProps.onChange(!toggleProps.checked)}
      style={{
        width: '44px',
        height: '24px',
        'border-radius': tempoDesign.radius.full,
        background: toggleProps.checked ? tempoDesign.colors.primary : tempoDesign.colors.secondary,
        border: 'none',
        cursor: 'pointer',
        position: 'relative',
        transition: `background ${tempoDesign.transitions.fast}`,
        'flex-shrink': 0,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '2px',
          left: toggleProps.checked ? '22px' : '2px',
          width: '20px',
          height: '20px',
          'border-radius': tempoDesign.radius.full,
          background: tempoDesign.colors.foreground,
          transition: `left ${tempoDesign.transitions.fast}`,
        }}
      />
    </button>
  );

  // Number input with +/- buttons
  const NumberInput: Component<{
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    step?: number;
    suffix?: string;
  }> = (inputProps) => {
    const step = createMemo(() => inputProps.step ?? 5);
    const min = createMemo(() => inputProps.min ?? 5);
    const max = createMemo(() => inputProps.max ?? 120);

    return (
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <button
          onClick={() => inputProps.onChange(Math.max(min(), inputProps.value - step()))}
          disabled={inputProps.value <= min()}
          style={{
            width: '32px',
            height: '32px',
            'border-radius': tempoDesign.radius.md,
            background: tempoDesign.colors.secondary,
            border: `1px solid ${tempoDesign.colors.border}`,
            color: tempoDesign.colors.foreground,
            'font-size': tempoDesign.typography.sizes.lg,
            cursor: inputProps.value <= min() ? 'not-allowed' : 'pointer',
            opacity: inputProps.value <= min() ? 0.5 : 1,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          -
        </button>
        <div
          style={{
            'min-width': '60px',
            'text-align': 'center',
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
          }}
        >
          {inputProps.value}
          <Show when={inputProps.suffix}>
            <span style={{ color: tempoDesign.colors.mutedForeground, 'margin-left': '4px' }}>
              {inputProps.suffix}
            </span>
          </Show>
        </div>
        <button
          onClick={() => inputProps.onChange(Math.min(max(), inputProps.value + step()))}
          disabled={inputProps.value >= max()}
          style={{
            width: '32px',
            height: '32px',
            'border-radius': tempoDesign.radius.md,
            background: tempoDesign.colors.secondary,
            border: `1px solid ${tempoDesign.colors.border}`,
            color: tempoDesign.colors.foreground,
            'font-size': tempoDesign.typography.sizes.lg,
            cursor: inputProps.value >= max() ? 'not-allowed' : 'pointer',
            opacity: inputProps.value >= max() ? 0.5 : 1,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          +
        </button>
      </div>
    );
  };

  // Toggle row with inline switch
  const ToggleRow: Component<{
    label: string;
    description?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }> = (toggleRowProps) => (
    <div
      style={{
        display: 'flex',
        'justify-content': 'space-between',
        'align-items': 'flex-start',
        'margin-bottom': '16px',
      }}
    >
      <div style={{ flex: 1, 'margin-right': '12px' }}>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
          }}
        >
          {toggleRowProps.label}
        </span>
        <Show when={toggleRowProps.description}>
          <p
            style={{
              margin: '4px 0 0 0',
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            {toggleRowProps.description}
          </p>
        </Show>
      </div>
      <ToggleSwitch checked={toggleRowProps.checked} onChange={toggleRowProps.onChange} />
    </div>
  );

  // App Preferences handlers (auto-save)
  const handleDefaultTabChange = (tab: string) => {
    setDefaultTab(tab as TempoTab);
    TempoSettingsService.setDefaultTab(tab as TempoTab);
  };

  const handleDefaultSessionFilterChange = (filter: string) => {
    setDefaultSessionFilter(filter as SessionFilterDefault);
    TempoSettingsService.setDefaultSessionFilter(filter as SessionFilterDefault);
  };

  const handleDefaultQueueStrategyChange = (strategy: string) => {
    setDefaultQueueStrategy(strategy as SuggestionStrategy);
    TempoSettingsService.setDefaultQueueStrategy(strategy as SuggestionStrategy);
  };

  // Task Defaults handlers (auto-save)
  const handleDefaultTaskPriorityChange = (priority: string) => {
    setDefaultTaskPriority(priority as TaskPriority);
    TempoSettingsService.setDefaultTaskPriority(priority as TaskPriority);
  };

  const handleDefaultTaskDurationChange = (duration: number) => {
    setDefaultTaskDuration(duration);
    TempoSettingsService.setDefaultTaskDuration(duration);
  };

  const handleFrogTimeOfDayChange = (time: string) => {
    setFrogTimeOfDay(time as FrogTimeOfDay);
    TempoSettingsService.setFrogTimeOfDay(time as FrogTimeOfDay);
  };

  const handleMaxFrogsPerDayChange = (max: number) => {
    setMaxFrogsPerDay(max);
    TempoSettingsService.setMaxFrogsPerDay(max);
  };

  const handleAutoScheduleChange = (enabled: boolean) => {
    setAutoScheduleNewTasks(enabled);
    TempoSettingsService.setAutoSchedule(enabled);
  };

  // Onboarding handlers
  const handleTipsToggle = (enabled: boolean) => {
    if (enabled) {
      TempoOnboardingService.reEnableTips();
    } else {
      TempoOnboardingService.skipAll();
    }
    setTipsEnabled(enabled);
  };

  const handleReplayTour = () => {
    TempoOnboardingService.reset();
    setTipsEnabled(true);
    props.onClose();
  };

  // Queue reorganization handler
  const handleReorganizeQueue = async () => {
    setIsReorganizing(true);
    setReorganizeResult(null);

    try {
      const result = await applyProductPrioritization();
      setReorganizeResult(result);
    } catch (error) {
      setReorganizeResult({
        success: false,
        updatedByProject: {},
        totalUpdated: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      });
    } finally {
      setIsReorganizing(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    setSuccess(false);

    try {
      if (apiKeyMode() === 'bring-your-own') {
        const key = apiKey().trim();
        if (!key) {
          setError('API key is required for Bring Your Own mode');
          return;
        }

        if (!ApiConfigService.isValidApiKey(key)) {
          setError('Invalid API key format. Claude API keys should start with "sk-"');
          return;
        }

        setIsSaving(true);
        ApiConfigService.setApiKeyMode('bring-your-own');
        ApiConfigService.setClaudeApiKey(key);
      } else {
        // For managed mode - user already has subscription (we only show this option if they do)
        setIsSaving(true);
        ApiConfigService.setApiKeyMode('managed');
      }

      setSuccess(true);

      // Show success message for 2 seconds then close
      setTimeout(() => {
        props.onClose();
        props.onSave?.();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    // Reset form if closing without saving
    setApiKeyMode(initialConfig.apiKeyMode);
    setApiKey(initialConfig.claudeApiKey || '');
    setError(null);
    setSuccess(false);
    props.onClose();
  };

  const hasTempoExtras = () => canUseTempoAI().allowed;

  // Auto-select managed mode if user has Tempo Extras subscription
  createEffect(() => {
    if (hasTempoExtras() && !ApiConfigService.hasApiKey()) {
      setApiKeyMode('managed');
    }
  });

  // Cloud sync state
  const syncAccess = canUseTempoSync();
  const { state: syncState, isEnabled: syncEnabled, syncNow, resolveConflict } = useTempoSync();
  const [showConflictModal, setShowConflictModal] = createSignal(false);

  // Show conflict modal when conflict detected
  createEffect(() => {
    if (syncState()?.status === 'conflict' && syncState()?.conflict) {
      setShowConflictModal(true);
    }
  });

  const handleResolveConflict = async (choice: 'local' | 'remote') => {
    await resolveConflict(choice);
    setShowConflictModal(false);
  };

  const formatLastSynced = (timestamp: string | null): string => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
  const unsubscribeSync = subscribeToTempoSync(() => {
    // Reload settings from services to pick up synced changes
    setDefaultTab(TempoSettingsService.getDefaultTab());
    setDefaultSessionFilter(TempoSettingsService.getDefaultSessionFilter());
    setDefaultQueueStrategy(TempoSettingsService.getDefaultQueueStrategy());
    setDefaultTaskPriority(TempoSettingsService.getDefaultTaskPriority());
    setDefaultTaskDuration(TempoSettingsService.getDefaultTaskDuration());
    setFrogTimeOfDay(TempoSettingsService.getFrogTimeOfDay());
    setMaxFrogsPerDay(TempoSettingsService.getMaxFrogsPerDay());
    setAutoScheduleNewTasks(TempoSettingsService.isAutoScheduleEnabled());
  });
  onCleanup(() => unsubscribeSync());

  // Handle ESC key to close sidebar
  createEffect(() => {
    if (!props.isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    onCleanup(() => window.removeEventListener('keydown', handleEscape));
  });

  return (
    <Show when={props.isOpen}>
      <style>
        {`
          @keyframes slideInFromRight {
            from {
              transform: translateX(100%);
            }
            to {
              transform: translateX(0);
            }
          }
          @keyframes fadeIn {
            from {
              opacity: 0;
            }
            to {
              opacity: 1;
            }
          }
        `}
      </style>

      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          'z-index': 50,
          animation: 'fadeIn 0.2s ease-out',
        }}
        onClick={handleClose}
      />

      {/* Security Warning Modal */}
      <Show when={showSecurityWarning()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.7)',
            'z-index': 60,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '20px',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={() => setShowSecurityWarning(false)}
        >
          <div
            style={{
              background: tempoDesign.colors.background,
              'border-radius': tempoDesign.radius.lg,
              padding: '24px',
              'max-width': '400px',
              width: '100%',
              'box-shadow': '0 8px 32px rgba(0, 0, 0, 0.4)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'margin-bottom': '16px',
              }}
            >
              <Warning size={20} style={{ color: tempoDesign.colors.destructive }} />
              <h3
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Security Notice
              </h3>
            </div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                'margin-bottom': '20px',
              }}
            >
              <p style={{ margin: '0 0 12px 0' }}>
                Your API key is stored <strong>unencrypted</strong> in your browser's localStorage.
                It could potentially be accessed by:
              </p>
              <ul style={{ margin: '0 0 12px 0', 'padding-left': '20px' }}>
                <li>Browser extensions</li>
                <li>Other scripts on this page</li>
                <li>Anyone with physical access to your device</li>
              </ul>
              <p style={{ margin: 0, 'font-weight': tempoDesign.typography.weights.medium }}>
                By using this feature, you accept full responsibility for your API key's security.
                Thoughtful App Co. is not liable for any unauthorized usage or charges.
              </p>
            </div>
            <Button
              onClick={() => setShowSecurityWarning(false)}
              style={{
                width: '100%',
                'font-weight': tempoDesign.typography.weights.semibold,
              }}
            >
              I Understand
            </Button>
          </div>
        </div>
      </Show>

      {/* Sidebar */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          'max-width': '400px',
          'z-index': 51,
          background: tempoDesign.colors.background,
          'box-shadow': '-4px 0 24px rgba(0, 0, 0, 0.3)',
          'overflow-y': 'auto',
          animation: 'slideInFromRight 0.3s ease-out',
          display: 'flex',
          'flex-direction': 'column',
        }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Mobile Close Button - Top Right */}
        <Show when={isMobile()}>
          <button
            onClick={handleClose}
            style={{
              position: 'absolute',
              top: 'calc(12px + env(safe-area-inset-top, 0px))',
              right: '12px',
              width: '44px',
              height: '44px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              'border-radius': '12px',
              color: 'rgba(255, 255, 255, 0.8)',
              cursor: 'pointer',
              'z-index': 10,
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
            }}
            aria-label="Close"
          >
            <X size={24} />
          </button>
        </Show>

        {/* Header */}
        <div
          style={{
            padding: '20px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            'flex-shrink': 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              'margin-bottom': '8px',
            }}
          >
            <h2
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
              }}
            >
              Settings
            </h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClose}
              style={{
                height: '32px',
                width: '32px',
                'border-radius': tempoDesign.radius.full,
              }}
            >
              <X size={16} />
            </Button>
          </div>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            Configure AI, app preferences, and task defaults
          </p>
        </div>

        {/* Content */}
        <div
          style={{
            flex: 1,
            'overflow-y': 'auto',
            padding: '20px',
            display: 'flex',
            'flex-direction': 'column',
            gap: '20px',
          }}
        >
          {/* Mode Selection */}
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
            <p
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
                margin: '0 0 8px 0',
              }}
            >
              Select an option:
            </p>

            {/* Option 1: Bring Your Own */}
            <div
              style={{
                padding: '16px',
                border: `2px solid ${apiKeyMode() === 'bring-your-own' ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.lg,
                cursor: 'pointer',
                background:
                  apiKeyMode() === 'bring-your-own'
                    ? `${tempoDesign.colors.primary}08`
                    : 'transparent',
                transition: 'all 0.2s ease-out',
              }}
              onClick={() => {
                setApiKeyMode('bring-your-own');
                setError(null);
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'flex-start',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    width: '20px',
                    height: '20px',
                    'border-radius': '50%',
                    border: `2px solid ${apiKeyMode() === 'bring-your-own' ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'flex-shrink': 0,
                    'margin-top': '2px',
                  }}
                >
                  <Show when={apiKeyMode() === 'bring-your-own'}>
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        background: tempoDesign.colors.primary,
                      }}
                    />
                  </Show>
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      'margin-bottom': '4px',
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.base,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Bring Your Own Key
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowSecurityWarning(true);
                      }}
                      onMouseEnter={() => setIsViewRisksHovering(true)}
                      onMouseLeave={() => setIsViewRisksHovering(false)}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '4px',
                        background: isViewRisksHovering()
                          ? `${tempoDesign.colors.destructive}15`
                          : 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.destructive,
                        padding: '2px 6px',
                        'border-radius': tempoDesign.radius.sm,
                        transition: 'all 0.2s ease-out',
                        transform: isViewRisksHovering() ? 'scale(1.05)' : 'scale(1)',
                        'box-shadow': isViewRisksHovering()
                          ? `0 0 8px ${tempoDesign.colors.destructive}40`
                          : 'none',
                      }}
                      title="Security Notice"
                    >
                      <Warning size={12} />
                      <span>View risks</span>
                    </button>
                  </div>
                  <p
                    style={{
                      margin: '0 0 8px 0',
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Use your own Claude API key from Anthropic
                  </p>
                  <p
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Free • You manage costs
                  </p>
                </div>
              </div>
            </div>

            {/* Option 2: Tempo Extras */}
            <div
              style={{
                padding: '16px',
                border: `2px solid ${apiKeyMode() === 'managed' ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.lg,
                cursor: 'pointer',
                background:
                  apiKeyMode() === 'managed' ? `${tempoDesign.colors.primary}08` : 'transparent',
                transition: 'all 0.2s ease-out',
                position: 'relative',
              }}
              onClick={() => {
                setApiKeyMode('managed');
                setError(null);
              }}
            >
              <Show when={hasTempoExtras()}>
                <div
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.frog,
                  }}
                >
                  <Check size={14} />
                  <span>Active</span>
                </div>
              </Show>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'flex-start',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    width: '20px',
                    height: '20px',
                    'border-radius': '50%',
                    border: `2px solid ${apiKeyMode() === 'managed' ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'flex-shrink': 0,
                    'margin-top': '2px',
                  }}
                >
                  <Show when={apiKeyMode() === 'managed'}>
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        background: tempoDesign.colors.primary,
                      }}
                    />
                  </Show>
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      'margin-bottom': '4px',
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.base,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Tempo Extras
                    </h3>
                    <Star size={14} weight="fill" style={{ color: tempoDesign.colors.primary }} />
                  </div>
                  <p
                    style={{
                      margin: '0 0 8px 0',
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Unlimited AI features with our managed service
                  </p>
                  <p
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    $16/month • No API key needed
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* APP PREFERENCES Section */}
          <div style={{ 'margin-top': '8px' }}>
            <SectionHeader
              icon={<Sliders size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="App Preferences"
            />

            <SettingRow label="Default Tab" description="Tab to show when opening Tempo">
              <ButtonGroup
                options={[
                  { value: 'backlog', label: 'Queue' },
                  { value: 'sessions', label: 'Sessions' },
                  { value: 'ledger', label: 'Ledger' },
                  // Only show Braindump option when feature is enabled
                  ...(isTempoCreateEnabled() ? [{ value: 'tasks', label: 'Braindump' }] : []),
                ]}
                selected={
                  defaultTab() === 'tasks' && !isTempoCreateEnabled() ? 'backlog' : defaultTab()
                }
                onChange={handleDefaultTabChange}
              />
            </SettingRow>

            <SettingRow
              label="Default Session Filter"
              description="Initial filter for sessions view"
            >
              <ButtonGroup
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'planned', label: 'Planned' },
                  { value: 'in-progress', label: 'Active' },
                  { value: 'completed', label: 'Done' },
                  { value: 'archived', label: 'Archived' },
                ]}
                selected={defaultSessionFilter()}
                onChange={handleDefaultSessionFilterChange}
              />
            </SettingRow>

            <SettingRow
              label="Default Queue Strategy"
              description="How tasks are suggested for sessions"
            >
              <ButtonGroup
                options={[
                  { value: 'priority', label: 'Priority' },
                  { value: 'quick-wins', label: 'Quick Wins' },
                  { value: 'due-date', label: 'Due Date' },
                  { value: 'balanced', label: 'Balanced' },
                ]}
                selected={defaultQueueStrategy()}
                onChange={handleDefaultQueueStrategyChange}
              />
            </SettingRow>
          </div>

          {/* HELP & TIPS Section */}
          <div style={{ 'margin-top': '8px' }}>
            <SectionHeader
              icon={<Lightbulb size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Help & Tips"
            />

            <ToggleRow
              label="Show Tips"
              description="Display onboarding hints and contextual guidance"
              checked={tipsEnabled()}
              onChange={handleTipsToggle}
            />

            <SettingRow
              label="Replay Tour"
              description="Restart the guided walkthrough for each Tempo view"
            >
              <button
                onClick={handleReplayTour}
                style={{
                  display: 'inline-flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  background: tempoDesign.colors.secondary,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  color: tempoDesign.colors.foreground,
                  'font-family': tempoDesign.typography.fontFamily,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  cursor: 'pointer',
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                <ArrowCounterClockwise size={14} />
                Restart Tour
              </button>
            </SettingRow>
          </div>

          {/* QUEUE MANAGEMENT Section */}
          <div style={{ 'margin-top': '8px' }}>
            <SectionHeader
              icon={<Queue size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Queue Management"
            />

            <SettingRow
              label="Reorganize Queue"
              description="Move Echoprax & JustInCase to Later, Celander & Nurture to top"
            >
              <button
                onClick={handleReorganizeQueue}
                disabled={isReorganizing()}
                style={{
                  display: 'inline-flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  background: tempoDesign.colors.secondary,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  color: tempoDesign.colors.foreground,
                  'font-family': tempoDesign.typography.fontFamily,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  cursor: isReorganizing() ? 'not-allowed' : 'pointer',
                  opacity: isReorganizing() ? 0.6 : 1,
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                {isReorganizing() ? 'Working...' : 'Apply Priority'}
              </button>
            </SettingRow>

            {/* Reorganize result */}
            <Show when={reorganizeResult()}>
              <div
                style={{
                  'margin-top': '12px',
                  padding: '12px',
                  background: reorganizeResult()?.success
                    ? `${tempoDesign.colors.frog}10`
                    : `${tempoDesign.colors.destructive}10`,
                  border: `1px solid ${
                    reorganizeResult()?.success
                      ? tempoDesign.colors.frog
                      : tempoDesign.colors.destructive
                  }30`,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: reorganizeResult()?.success
                      ? tempoDesign.colors.frog
                      : tempoDesign.colors.destructive,
                    'margin-bottom': '8px',
                  }}
                >
                  {reorganizeResult()?.success
                    ? `Updated ${reorganizeResult()?.totalUpdated} tasks`
                    : 'Failed to reorganize queue'}
                </div>
                <Show
                  when={reorganizeResult()?.success && (reorganizeResult()?.totalUpdated ?? 0) > 0}
                >
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    <For each={Object.entries(reorganizeResult()?.updatedByProject || {})}>
                      {([project, count]) => (
                        <div style={{ display: 'flex', 'justify-content': 'space-between' }}>
                          <span>{project}:</span>
                          <span>{count} tasks</span>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </Show>
          </div>

          {/* TASK DEFAULTS Section */}
          <div style={{ 'margin-top': '8px' }}>
            <SectionHeader
              icon={<ListBullets size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Task Defaults"
            />

            <SettingRow label="Default Priority" description="Priority assigned to new tasks">
              <ButtonGroup
                options={[
                  { value: 'urgent', label: 'Urgent' },
                  { value: 'high', label: 'High' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'low', label: 'Low' },
                ]}
                selected={defaultTaskPriority()}
                onChange={handleDefaultTaskPriorityChange}
              />
            </SettingRow>

            <SettingRow label="Default Duration" description="Estimated time for new tasks">
              <NumberInput
                value={defaultTaskDuration()}
                onChange={handleDefaultTaskDurationChange}
                min={5}
                max={120}
                step={5}
                suffix="min"
              />
            </SettingRow>

            <SettingRow label="Frog Time of Day" description="When to schedule your hardest tasks">
              <ButtonGroup
                options={[
                  { value: 'morning', label: 'Morning' },
                  { value: 'afternoon', label: 'Afternoon' },
                  { value: 'evening', label: 'Evening' },
                ]}
                selected={frogTimeOfDay()}
                onChange={handleFrogTimeOfDayChange}
              />
            </SettingRow>

            <SettingRow label="Max Frogs Per Day" description="Limit challenging tasks per day">
              <NumberInput
                value={maxFrogsPerDay()}
                onChange={handleMaxFrogsPerDayChange}
                min={1}
                max={10}
                step={1}
              />
            </SettingRow>

            <ToggleRow
              label="Auto-Schedule New Tasks"
              description="Automatically add new tasks to the next session"
              checked={autoScheduleNewTasks()}
              onChange={handleAutoScheduleChange}
            />
          </div>

          {/* Cloud Sync Section */}
          <Show when={syncAccess.allowed && syncEnabled()}>
            <div
              style={{
                'border-top': `1px solid ${tempoDesign.colors.border}`,
                'padding-top': '20px',
                'margin-top': '4px',
              }}
            >
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  margin: '0 0 12px 0',
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                }}
              >
                <CloudArrowUp size={16} />
                Cloud Sync
              </p>

              <div
                style={{
                  padding: '12px',
                  background: `${tempoDesign.colors.primary}08`,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.lg,
                }}
              >
                {/* Sync Status */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': '8px',
                  }}
                >
                  <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                    <SyncSpaceIcon
                      status={syncState()?.status ?? 'idle'}
                      color={
                        syncState()?.status === 'idle'
                          ? tempoDesign.colors.frog
                          : syncState()?.status === 'syncing'
                            ? tempoDesign.colors.primary
                            : syncState()?.status === 'offline'
                              ? tempoDesign.colors.mutedForeground
                              : tempoDesign.colors.destructive
                      }
                      size={16}
                    />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      {syncState()?.status === 'idle' && 'Synced'}
                      {syncState()?.status === 'syncing' && 'Syncing...'}
                      {syncState()?.status === 'offline' && 'Offline'}
                      {syncState()?.status === 'error' && 'Sync Error'}
                      {syncState()?.status === 'conflict' && 'Conflict'}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={syncNow}
                    disabled={syncState()?.status === 'syncing'}
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      padding: '4px 8px',
                      height: 'auto',
                    }}
                  >
                    Sync Now
                  </Button>
                </div>

                {/* Last Synced */}
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Last synced: {formatLastSynced(syncState()?.lastSyncedAt || null)}
                </div>

                {/* Error message — small, subtle, actionable */}
                <Show when={syncState()?.lastError && syncState()?.status === 'error'}>
                  <div style={{ 'margin-top': '8px' }}>
                    <SyncErrorMessage
                      lastError={syncState()!.lastError}
                      onRetry={syncNow}
                      color={tempoDesign.colors.mutedForeground}
                    />
                  </div>
                </Show>
              </div>
            </div>
          </Show>

          {/* Data Backups */}
          <div style={{ 'padding-top': '16px' }}>
            <SyncBackupRestore app="tempo" />
          </div>

          {/* Sync Conflict Modal */}
          <SyncConflictModal
            isOpen={showConflictModal()}
            conflict={syncState()?.conflict || null}
            onResolve={handleResolveConflict}
            onClose={() => setShowConflictModal(false)}
          />

          {/* Bring Your Own - API Key Input */}
          <Show when={apiKeyMode() === 'bring-your-own'}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
                'padding-top': '8px',
              }}
            >
              <label
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Claude API Key
              </label>
              <Input
                type="password"
                placeholder="sk-ant-..."
                value={apiKey()}
                onInput={(e) => {
                  setApiKey(e.currentTarget.value);
                  setError(null);
                }}
                disabled={isSaving()}
                style={{
                  width: '100%',
                  'font-size': tempoDesign.typography.sizes.sm,
                }}
              />
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  margin: '4px 0 0 0',
                }}
              >
                Get your key from{' '}
                <a
                  href="https://console.anthropic.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: tempoDesign.colors.primary,
                    'text-decoration': 'underline',
                    cursor: 'pointer',
                  }}
                >
                  Anthropic Console
                </a>
              </p>
            </div>
          </Show>

          {/* Tempo Extras - Info and CTA */}
          <Show when={apiKeyMode() === 'managed'}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '12px',
                'padding-top': '8px',
              }}
            >
              <Show when={!hasTempoExtras()}>
                {/* Simplified sales pitch for non-subscribers */}
                <div
                  style={{
                    'background-color': `${tempoDesign.colors.primary}10`,
                    border: `1px solid ${tempoDesign.colors.primary}30`,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '16px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  <p
                    style={{
                      margin: '0 0 12px 0',
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Unlimited AI features without managing API keys.
                  </p>
                  <p
                    style={{
                      margin: '0 0 16px 0',
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    $16/month
                  </p>
                  <Button
                    onClick={() => {
                      window.location.href = '/pricing#tempo-extras';
                    }}
                    style={{
                      width: '100%',
                      'font-weight': tempoDesign.typography.weights.semibold,
                    }}
                  >
                    Subscribe
                  </Button>
                </div>
              </Show>

              <Show when={hasTempoExtras()}>
                {/* Active subscription confirmation */}
                <div
                  style={{
                    'background-color': `${tempoDesign.colors.frog}10`,
                    border: `1px solid ${tempoDesign.colors.frog}30`,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '12px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.frog,
                    display: 'flex',
                    gap: '8px',
                    'align-items': 'flex-start',
                  }}
                >
                  <Check size={16} style={{ 'flex-shrink': 0, 'margin-top': '2px' }} />
                  <div>
                    <p style={{ margin: '0 0 2px 0', 'font-weight': 'bold' }}>
                      Tempo Extras Active
                    </p>
                    <p style={{ margin: 0, 'font-size': tempoDesign.typography.sizes.xs }}>
                      You have full access to all AI features. No API key needed - we handle
                      everything for you.
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    'background-color': `${tempoDesign.colors.primary}10`,
                    border: `1px solid ${tempoDesign.colors.primary}30`,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '12px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', 'align-items': 'flex-start' }}>
                    <Star
                      size={16}
                      weight="fill"
                      style={{
                        'flex-shrink': 0,
                        'margin-top': '2px',
                        color: tempoDesign.colors.primary,
                      }}
                    />
                    <div>
                      <p style={{ margin: '0 0 4px 0', 'font-weight': 'bold' }}>Your Benefits</p>
                      <ul
                        style={{
                          margin: 0,
                          'padding-left': '16px',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        <li>Unlimited brain dump processing</li>
                        <li>AI task refinement & prioritization</li>
                        <li>Smart scheduling suggestions</li>
                        <li>No API key management</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </Show>
            </div>
          </Show>

          {/* Error Message */}
          <Show when={error()}>
            <div
              style={{
                display: 'flex',
                'align-items': 'flex-start',
                gap: '8px',
                'background-color': `${tempoDesign.colors.destructive}10`,
                border: `1px solid ${tempoDesign.colors.destructive}30`,
                'border-radius': tempoDesign.radius.lg,
                padding: '12px',
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.destructive,
              }}
            >
              <Warning size={16} style={{ 'flex-shrink': 0, 'margin-top': '2px' }} />
              <span>{error()}</span>
            </div>
          </Show>

          {/* Success Message */}
          <Show when={success()}>
            <div
              style={{
                display: 'flex',
                'align-items': 'flex-start',
                gap: '8px',
                'background-color': `${tempoDesign.colors.frog}10`,
                border: `1px solid ${tempoDesign.colors.frog}30`,
                'border-radius': tempoDesign.radius.lg,
                padding: '12px',
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.frog,
              }}
            >
              <Check size={16} style={{ 'flex-shrink': 0, 'margin-top': '2px' }} />
              <span>Configuration saved successfully!</span>
            </div>
          </Show>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            padding: '20px',
            'border-top': `1px solid ${tempoDesign.colors.border}`,
            'justify-content': 'flex-end',
            'flex-shrink': 0,
          }}
        >
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSaving()}
            style={{ 'min-width': '80px' }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={(apiKeyMode() === 'bring-your-own' && !apiKey().trim()) || isSaving()}
            style={{ 'min-width': '80px' }}
          >
            {isSaving() ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>
    </Show>
  );
};

// Export legacy name for backward compatibility
export const SettingsModal = SettingsSidebar;
