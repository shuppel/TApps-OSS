/**
 * Audio Notification Service for Tempo Timer
 *
 * Handles preloading, caching, and playing audio files for timer events.
 * Respects user preferences (default/gentle/none) from TempoProfile.
 * Falls back to Web Audio API generated tones if audio files are missing.
 *
 * Audio files expected at /audio/tempo/:
 * - alert.wav (timer complete)
 * - approval.wav (session complete)
 * - swish.flac (gentle warning - 5min, 1min)
 * - button-click.wav (urgent warning - 30sec)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { TempoProfileService, type NotificationSound } from './tempo-profile.service';

const log = logger.create('AudioNotification');

/** Audio event types mapped to their purpose */
export type AudioEventType =
  | 'timer-complete'
  | 'session-complete'
  | 'warning-gentle'
  | 'warning-urgent'
  | 'task-complete'
  | 'timebox-complete';

/** Audio file configuration */
const AUDIO_CONFIG: Record<
  AudioEventType,
  { path: string; volume: { default: number; gentle: number } }
> = {
  'timer-complete': {
    path: '/audio/tempo/alert.wav',
    volume: { default: 0.8, gentle: 0.4 },
  },
  'session-complete': {
    path: '/audio/tempo/approval.wav',
    volume: { default: 0.9, gentle: 0.5 },
  },
  'warning-gentle': {
    path: '/audio/tempo/swish.flac',
    volume: { default: 0.5, gentle: 0.25 },
  },
  'warning-urgent': {
    path: '/audio/tempo/button-click.wav',
    volume: { default: 0.6, gentle: 0.3 },
  },
  'task-complete': {
    path: '/audio/tempo/button-click.wav',
    volume: { default: 0.4, gentle: 0.2 },
  },
  'timebox-complete': {
    path: '/audio/tempo/approval.wav',
    volume: { default: 0.7, gentle: 0.35 },
  },
};

/**
 * Singleton service for audio notifications.
 * Preloads audio files on first use and caches them for instant playback.
 */
class AudioNotificationService {
  private audioCache: Map<AudioEventType, HTMLAudioElement> = new Map();
  private audioContext: AudioContext | null = null;
  private preloadPromise: Promise<void> | null = null;
  private isSupported: boolean = true;

  constructor() {
    this.checkSupport();
  }

  private checkSupport(): void {
    if (typeof window === 'undefined' || !window.Audio) {
      this.isSupported = false;
      log.warn('Audio API not supported in this environment');
    }
  }

  /**
   * Preload all audio files into cache.
   * Called lazily on first play attempt.
   */
  async preload(): Promise<void> {
    if (this.preloadPromise) return this.preloadPromise;
    if (!this.isSupported) return;

    this.preloadPromise = this.doPreload();
    return this.preloadPromise;
  }

  private async doPreload(): Promise<void> {
    const entries = Object.entries(AUDIO_CONFIG) as [
      AudioEventType,
      (typeof AUDIO_CONFIG)[AudioEventType],
    ][];

    const loadPromises = entries.map(async ([type, config]) => {
      try {
        const audio = new Audio(config.path);
        audio.preload = 'auto';

        await new Promise<void>((resolve, reject) => {
          audio.addEventListener('canplaythrough', () => resolve(), { once: true });
          audio.addEventListener(
            'error',
            () => {
              log.warn(`Failed to load audio file: ${config.path}`);
              reject(new Error(`Failed to load ${config.path}`));
            },
            { once: true }
          );

          // Trigger load
          audio.load();
        });

        this.audioCache.set(type, audio);
        log.debug(`Preloaded audio: ${type}`);
      } catch {
        log.warn(`Audio file not available: ${config.path}, will use fallback tone`);
      }
    });

    await Promise.allSettled(loadPromises);
    log.info(`Audio preload complete. Cached: ${this.audioCache.size}/${entries.length} files`);
  }

  /**
   * Get or create the Web Audio API context for fallback tones.
   * Lazy initialization to avoid autoplay restrictions.
   */
  private getAudioContext(): AudioContext | null {
    if (this.audioContext) return this.audioContext;

    try {
      this.audioContext = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )();
      return this.audioContext;
    } catch {
      log.warn('Web Audio API not available for fallback tones');
      return null;
    }
  }

  /**
   * Play a fallback tone using Web Audio API when audio files are missing.
   */
  private playFallbackTone(type: AudioEventType, volume: number): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    // Resume context if suspended (autoplay policy)
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    // Different tone characteristics per event type
    const toneConfig: Record<
      AudioEventType,
      { freq: number; duration: number; type: OscillatorType }
    > = {
      'timer-complete': { freq: 880, duration: 0.3, type: 'sine' },
      'session-complete': { freq: 1046.5, duration: 0.5, type: 'sine' },
      'warning-gentle': { freq: 523.25, duration: 0.15, type: 'sine' },
      'warning-urgent': { freq: 659.25, duration: 0.2, type: 'triangle' },
      'task-complete': { freq: 698.46, duration: 0.1, type: 'sine' },
      'timebox-complete': { freq: 783.99, duration: 0.25, type: 'sine' },
    };

    const config = toneConfig[type];
    oscillator.type = config.type;
    oscillator.frequency.setValueAtTime(config.freq, ctx.currentTime);

    // Envelope: quick attack, gradual release
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + config.duration);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + config.duration);

    log.debug(`Played fallback tone: ${type}`);
  }

  /**
   * Play an audio notification for the given event type.
   * Respects user's notification sound preference.
   *
   * @param type - The event type to play audio for
   * @returns true if audio was played, false if muted or failed
   */
  async play(type: AudioEventType): Promise<boolean> {
    if (!this.isSupported) {
      log.debug('Audio not supported, skipping playback');
      return false;
    }

    // Check user preference
    const soundPref = TempoProfileService.getNotificationSound();
    if (soundPref === 'none') {
      log.debug(`Audio muted by user preference, skipping: ${type}`);
      return false;
    }

    // Ensure audio is preloaded
    await this.preload();

    const config = AUDIO_CONFIG[type];
    const volume = soundPref === 'gentle' ? config.volume.gentle : config.volume.default;

    // Try cached audio file first
    const cachedAudio = this.audioCache.get(type);
    if (cachedAudio) {
      try {
        // Clone the audio element for overlapping plays
        const audio = cachedAudio.cloneNode(true) as HTMLAudioElement;
        audio.volume = volume;
        await audio.play();
        log.debug(`Played audio: ${type} at volume ${volume}`);
        return true;
      } catch (error) {
        log.warn(`Failed to play cached audio: ${type}`, error);
        // Fall through to fallback tone
      }
    }

    // Fallback to generated tone
    this.playFallbackTone(type, volume);
    return true;
  }

  /**
   * Play a preview of the current sound setting.
   * Used when user changes notification sound preference.
   */
  async playPreview(): Promise<boolean> {
    return this.play('warning-gentle');
  }

  /**
   * Get current sound preference for display.
   */
  getSoundPreference(): NotificationSound {
    return TempoProfileService.getNotificationSound();
  }
}

/** Singleton instance */
export const audioNotificationService = new AudioNotificationService();
