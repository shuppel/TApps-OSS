/**
 * Profile Sidebar - User productivity preferences for Tempo
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  Show,
  createEffect,
  onCleanup,
  For,
  mergeProps,
  JSX,
  type Component as ComponentType,
} from 'solid-js';
import { X, User, Clock, Bell, Eye, ArrowSquareOut } from 'phosphor-solid';
import { useMobile } from '../../tenure/lib/use-mobile';
import { Button } from './button';
import { tempoDesign } from '../theme/tempo-design';
import {
  TempoProfileService,
  type WorkMode,
  type FocusIntensity,
  type AnnoyMeAggressiveness,
  type NotificationSound,
  type ReminderFrequency,
  type WeekStartDay,
  type TaskDensity,
} from '../services/tempo-profile.service';
import { audioNotificationService } from '../services/audio-notification.service';
import { useAuth } from '@shared/auth';
import { subscribeToTempoSync } from '@shared/sync';

interface ProfileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileSidebar: Component<ProfileSidebarProps> = (props) => {
  const auth = useAuth();
  const isMobile = useMobile();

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
      props.onClose();
    } else {
      // Reset position with animation
      sidebar.style.transition = 'transform 0.2s ease-out';
      sidebar.style.transform = 'translateX(0)';
      setTimeout(() => {
        sidebar.style.transition = '';
      }, 200);
    }
  };

  // Load initial profile
  const initialProfile = TempoProfileService.getProfile();

  // Work Style
  const [workMode, setWorkMode] = createSignal<WorkMode>(initialProfile.workMode);
  const [sessionLength, setSessionLength] = createSignal(initialProfile.preferredSessionLength);
  const [breakDuration, setBreakDuration] = createSignal(initialProfile.breakDuration);

  // Focus Settings
  const [focusIntensity, setFocusIntensity] = createSignal<FocusIntensity>(
    initialProfile.focusIntensity
  );
  const [annoyMeMode, setAnnoyMeMode] = createSignal(initialProfile.annoyMeMode);
  const [annoyMeAggressiveness, setAnnoyMeAggressiveness] = createSignal<AnnoyMeAggressiveness>(
    initialProfile.annoyMeAggressiveness
  );

  // Notifications
  const [notificationSound, setNotificationSound] = createSignal<NotificationSound>(
    initialProfile.notificationSound
  );
  const [reminderFrequency, setReminderFrequency] = createSignal<ReminderFrequency>(
    initialProfile.reminderFrequency
  );
  const [dailyDigestEnabled, setDailyDigestEnabled] = createSignal(
    initialProfile.dailyDigestEnabled
  );
  const [dailyDigestTime, setDailyDigestTime] = createSignal(initialProfile.dailyDigestTime);

  // Display
  const [use24HourTime, setUse24HourTime] = createSignal(initialProfile.use24HourTime);
  const [weekStartsOn, setWeekStartsOn] = createSignal<WeekStartDay>(initialProfile.weekStartsOn);
  const [taskDensity, setTaskDensity] = createSignal<TaskDensity>(initialProfile.taskDensity);

  // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
  const unsubscribeSync = subscribeToTempoSync(() => {
    // Reload profile from service to pick up synced changes
    const updatedProfile = TempoProfileService.getProfile();
    setWorkMode(updatedProfile.workMode);
    setSessionLength(updatedProfile.preferredSessionLength);
    setBreakDuration(updatedProfile.breakDuration);
    setFocusIntensity(updatedProfile.focusIntensity);
    setAnnoyMeMode(updatedProfile.annoyMeMode);
    setAnnoyMeAggressiveness(updatedProfile.annoyMeAggressiveness);
    setNotificationSound(updatedProfile.notificationSound);
    setReminderFrequency(updatedProfile.reminderFrequency);
    setDailyDigestEnabled(updatedProfile.dailyDigestEnabled);
    setDailyDigestTime(updatedProfile.dailyDigestTime);
    setUse24HourTime(updatedProfile.use24HourTime);
    setWeekStartsOn(updatedProfile.weekStartsOn);
    setTaskDensity(updatedProfile.taskDensity);
  });
  onCleanup(() => unsubscribeSync());

  // Handle ESC key to close sidebar
  createEffect(() => {
    if (!props.isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        props.onClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    onCleanup(() => window.removeEventListener('keydown', handleEscape));
  });

  // Section header component
  const SectionHeader: Component<{
    icon: ComponentType<{ size?: number; color?: string; weight?: string }>;
    title: string;
  }> = (sectionProps) => (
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
    const defaulted = mergeProps({ step: 5, min: 5, max: 120 }, inputProps);

    return (
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <button
          onClick={() =>
            inputProps.onChange(Math.max(defaulted.min, inputProps.value - defaulted.step))
          }
          disabled={inputProps.value <= defaulted.min}
          style={{
            width: '32px',
            height: '32px',
            'border-radius': tempoDesign.radius.md,
            background: tempoDesign.colors.secondary,
            border: `1px solid ${tempoDesign.colors.border}`,
            color: tempoDesign.colors.foreground,
            'font-size': tempoDesign.typography.sizes.lg,
            cursor: inputProps.value <= defaulted.min ? 'not-allowed' : 'pointer',
            opacity: inputProps.value <= defaulted.min ? 0.5 : 1,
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
          onClick={() =>
            inputProps.onChange(Math.min(defaulted.max, inputProps.value + defaulted.step))
          }
          disabled={inputProps.value >= defaulted.max}
          style={{
            width: '32px',
            height: '32px',
            'border-radius': tempoDesign.radius.md,
            background: tempoDesign.colors.secondary,
            border: `1px solid ${tempoDesign.colors.border}`,
            color: tempoDesign.colors.foreground,
            'font-size': tempoDesign.typography.sizes.lg,
            cursor: inputProps.value >= defaulted.max ? 'not-allowed' : 'pointer',
            opacity: inputProps.value >= defaulted.max ? 0.5 : 1,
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

  // Handler functions that auto-save
  const handleWorkModeChange = (mode: string) => {
    setWorkMode(mode as WorkMode);
    TempoProfileService.setWorkMode(mode as WorkMode);
  };

  const handleSessionLengthChange = (minutes: number) => {
    setSessionLength(minutes);
    TempoProfileService.setSessionLength(minutes);
  };

  const handleBreakDurationChange = (minutes: number) => {
    setBreakDuration(minutes);
    TempoProfileService.setBreakDuration(minutes);
  };

  const handleFocusIntensityChange = (intensity: string) => {
    setFocusIntensity(intensity as FocusIntensity);
    TempoProfileService.setFocusIntensity(intensity as FocusIntensity);
  };

  const handleAnnoyMeModeChange = (enabled: boolean) => {
    setAnnoyMeMode(enabled);
    TempoProfileService.setAnnoyMeMode(enabled);
  };

  const handleAnnoyMeAggressivenessChange = (level: string) => {
    setAnnoyMeAggressiveness(level as AnnoyMeAggressiveness);
    TempoProfileService.setAnnoyMeAggressiveness(level as AnnoyMeAggressiveness);
  };

  const handleNotificationSoundChange = (sound: string) => {
    setNotificationSound(sound as NotificationSound);
    TempoProfileService.setNotificationSound(sound as NotificationSound);

    // Play a preview sound when the user changes the setting (unless "none")
    if (sound !== 'none') {
      audioNotificationService.playPreview();
    }
  };

  const handleReminderFrequencyChange = (freq: string) => {
    setReminderFrequency(freq as ReminderFrequency);
    TempoProfileService.setReminderFrequency(freq as ReminderFrequency);
  };

  const handleDailyDigestChange = (enabled: boolean) => {
    setDailyDigestEnabled(enabled);
    TempoProfileService.setDailyDigest(enabled, dailyDigestTime());
  };

  const handleDailyDigestTimeChange = (time: string) => {
    setDailyDigestTime(time);
    TempoProfileService.setDailyDigest(dailyDigestEnabled(), time);
  };

  const handleUse24HourTimeChange = (use24Hour: boolean) => {
    setUse24HourTime(use24Hour);
    TempoProfileService.set24HourTime(use24Hour);
  };

  const handleWeekStartsOnChange = (day: string) => {
    setWeekStartsOn(day as WeekStartDay);
    TempoProfileService.setWeekStartDay(day as WeekStartDay);
  };

  const handleTaskDensityChange = (density: string) => {
    setTaskDensity(density as TaskDensity);
    TempoProfileService.setTaskDensity(density as TaskDensity);
  };

  // Get subscription status text
  const getSubscriptionStatus = () => {
    if (auth.hasAppExtras('tempo')) {
      return 'Tempo Extras';
    }
    if (auth.hasAppSync('tempo')) {
      return 'Tempo Sync';
    }
    return 'Free';
  };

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
        onClick={props.onClose}
      />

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
            onClick={props.onClose}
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
              Profile
            </h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={props.onClose}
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
            Customize your productivity preferences
          </p>
        </div>

        {/* Content */}
        <div
          style={{
            flex: 1,
            'overflow-y': 'auto',
            padding: '20px',
          }}
        >
          {/* Account Section */}
          <div style={{ 'margin-bottom': '28px' }}>
            <SectionHeader
              icon={<User size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Account"
            />

            <div
              style={{
                padding: '16px',
                background: tempoDesign.colors.card,
                'border-radius': tempoDesign.radius.lg,
                border: `1px solid ${tempoDesign.colors.border}`,
              }}
            >
              <Show
                when={auth.isAuthenticated()}
                fallback={
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Not signed in
                  </div>
                }
              >
                <div style={{ 'margin-bottom': '12px' }}>
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                      'margin-bottom': '4px',
                    }}
                  >
                    Email
                  </div>
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    {auth.user()?.email}
                  </div>
                </div>

                <div style={{ 'margin-bottom': '16px' }}>
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                      'margin-bottom': '4px',
                    }}
                  >
                    Subscription
                  </div>
                  <div
                    style={{
                      display: 'inline-block',
                      padding: '4px 10px',
                      background: auth.hasAppExtras('tempo')
                        ? `${tempoDesign.colors.primary}20`
                        : tempoDesign.colors.secondary,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: auth.hasAppExtras('tempo')
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.foreground,
                    }}
                  >
                    {getSubscriptionStatus()}
                  </div>
                </div>
              </Show>

              <a
                href="/settings"
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.primary,
                  'text-decoration': 'none',
                  'font-weight': tempoDesign.typography.weights.medium,
                }}
              >
                Account Settings
                <ArrowSquareOut size={14} />
              </a>
            </div>
          </div>

          {/* Work Style Section */}
          <div style={{ 'margin-bottom': '28px' }}>
            <SectionHeader
              icon={<Clock size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Work Style"
            />

            <SettingRow label="Work Mode">
              <ButtonGroup
                options={[
                  { value: 'pomodoro', label: 'Pomodoro' },
                  { value: 'flow', label: 'Flow' },
                  { value: 'custom', label: 'Custom' },
                ]}
                selected={workMode()}
                onChange={handleWorkModeChange}
              />
            </SettingRow>

            <SettingRow label="Session Length">
              <NumberInput
                value={sessionLength()}
                onChange={handleSessionLengthChange}
                min={5}
                max={120}
                step={5}
                suffix="min"
              />
            </SettingRow>

            <SettingRow label="Break Duration">
              <NumberInput
                value={breakDuration()}
                onChange={handleBreakDurationChange}
                min={1}
                max={30}
                step={1}
                suffix="min"
              />
            </SettingRow>
          </div>

          {/* Focus Settings Section */}
          <div style={{ 'margin-bottom': '28px' }}>
            <SectionHeader
              icon={<Eye size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Focus Settings"
            />

            <SettingRow label="Focus Intensity" description="How deeply you want to focus">
              <ButtonGroup
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'deep', label: 'Deep' },
                ]}
                selected={focusIntensity()}
                onChange={handleFocusIntensityChange}
              />
            </SettingRow>

            <ToggleRow
              label="Annoy Me Mode"
              description="Persistent reminders to stay on task"
              checked={annoyMeMode()}
              onChange={handleAnnoyMeModeChange}
            />

            <Show when={annoyMeMode()}>
              <SettingRow label="Aggressiveness">
                <ButtonGroup
                  options={[
                    { value: 'gentle', label: 'Gentle' },
                    { value: 'persistent', label: 'Persistent' },
                    { value: 'relentless', label: 'Relentless' },
                  ]}
                  selected={annoyMeAggressiveness()}
                  onChange={handleAnnoyMeAggressivenessChange}
                />
              </SettingRow>
            </Show>
          </div>

          {/* Notifications Section */}
          <div style={{ 'margin-bottom': '28px' }}>
            <SectionHeader
              icon={<Bell size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Notifications"
            />

            <SettingRow label="Sound">
              <ButtonGroup
                options={[
                  { value: 'default', label: 'Default' },
                  { value: 'gentle', label: 'Gentle' },
                  { value: 'none', label: 'None' },
                ]}
                selected={notificationSound()}
                onChange={handleNotificationSoundChange}
              />
            </SettingRow>

            <SettingRow label="Reminder Frequency">
              <ButtonGroup
                options={[
                  { value: 'aggressive', label: 'Aggressive' },
                  { value: 'moderate', label: 'Moderate' },
                  { value: 'minimal', label: 'Minimal' },
                ]}
                selected={reminderFrequency()}
                onChange={handleReminderFrequencyChange}
              />
            </SettingRow>

            <ToggleRow
              label="Daily Digest"
              description="Get a summary of your productivity each day"
              checked={dailyDigestEnabled()}
              onChange={handleDailyDigestChange}
            />

            <Show when={dailyDigestEnabled()}>
              <SettingRow label="Digest Time">
                <input
                  type="time"
                  value={dailyDigestTime()}
                  onInput={(e) => handleDailyDigestTimeChange(e.currentTarget.value)}
                  style={{
                    padding: '8px 12px',
                    background: tempoDesign.colors.secondary,
                    border: `1px solid ${tempoDesign.colors.border}`,
                    'border-radius': tempoDesign.radius.md,
                    color: tempoDesign.colors.foreground,
                    'font-family': tempoDesign.typography.fontFamily,
                    'font-size': tempoDesign.typography.sizes.sm,
                    outline: 'none',
                  }}
                />
              </SettingRow>
            </Show>
          </div>

          {/* Display Section */}
          <div style={{ 'margin-bottom': '28px' }}>
            <SectionHeader
              icon={<Eye size={18} style={{ color: tempoDesign.colors.primary }} />}
              title="Display"
            />

            <ToggleRow
              label="24-Hour Time"
              description="Use 24-hour format instead of AM/PM"
              checked={use24HourTime()}
              onChange={handleUse24HourTimeChange}
            />

            <SettingRow label="Week Starts On">
              <ButtonGroup
                options={[
                  { value: 'sunday', label: 'Sunday' },
                  { value: 'monday', label: 'Monday' },
                ]}
                selected={weekStartsOn()}
                onChange={handleWeekStartsOnChange}
              />
            </SettingRow>

            <SettingRow label="Task Density" description="How compact tasks appear in lists">
              <ButtonGroup
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'comfortable', label: 'Comfortable' },
                  { value: 'spacious', label: 'Spacious' },
                ]}
                selected={taskDensity()}
                onChange={handleTaskDensityChange}
              />
            </SettingRow>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 20px',
            'border-top': `1px solid ${tempoDesign.colors.border}`,
            'flex-shrink': 0,
          }}
        >
          <Button variant="outline" onClick={props.onClose} style={{ width: '100%' }}>
            Close
          </Button>
        </div>
      </div>
    </Show>
  );
};
