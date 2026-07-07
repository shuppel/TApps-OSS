/**
 * Ambient Sound Service for Zen Break Experience
 *
 * Generates ambient soundscapes using Web Audio API for break periods.
 * Supports multiple sound profiles: rain, summer night, ocean waves, forest, wind.
 * Silence is the default - sounds are opt-in.
 *
 * All sounds are procedurally generated (no audio files needed) using
 * noise generators, filters, and LFOs for natural variation.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';

const log = logger.create('AmbientSound');

export type AmbientSoundType = 'silence' | 'rain' | 'summer-night' | 'ocean' | 'wind';

/** Human-readable labels */
export const AMBIENT_SOUND_LABELS: Record<AmbientSoundType, string> = {
  silence: 'Silence',
  rain: 'Rain',
  'summer-night': 'Summer Night',
  ocean: 'Ocean Waves',
  wind: 'Gentle Wind',
};

/** All available sound types in display order */
export const AMBIENT_SOUND_OPTIONS: AmbientSoundType[] = [
  'silence',
  'rain',
  'summer-night',
  'ocean',
  'wind',
];

const DEFAULT_VOLUME = 0.3;
const FADE_DURATION_S = 2.0;

/**
 * Singleton service for ambient sound during zen breaks.
 */
class AmbientSoundService {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private currentSound: AmbientSoundType = 'silence';
  private isPlaying = false;
  private volume = DEFAULT_VOLUME;

  /**
   * Initialize or resume the AudioContext.
   * Must be called from a user gesture context for autoplay compliance.
   */
  private ensureContext(): AudioContext | null {
    if (this.context && this.context.state !== 'closed') {
      if (this.context.state === 'suspended') {
        this.context.resume().catch(() => {
          log.warn('Failed to resume audio context');
        });
      }
      return this.context;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new AudioCtx();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.context.destination);
      log.debug('Audio context created');
      return this.context;
    } catch {
      log.warn('Web Audio API not available');
      return null;
    }
  }

  /**
   * Start playing an ambient sound.
   * Fades in over FADE_DURATION_S seconds.
   */
  play(soundType: AmbientSoundType, volume?: number): void {
    if (soundType === 'silence') {
      this.stop();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // If switching sounds, stop current first
    if (this.isPlaying) {
      this.stopNodes();
    }

    this.currentSound = soundType;
    this.volume = volume ?? DEFAULT_VOLUME;

    try {
      switch (soundType) {
        case 'rain':
          this.createRain(ctx);
          break;
        case 'summer-night':
          this.createSummerNight(ctx);
          break;
        case 'ocean':
          this.createOcean(ctx);
          break;
        case 'wind':
          this.createWind(ctx);
          break;
      }

      // Fade in
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0, ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(this.volume, ctx.currentTime + FADE_DURATION_S);

      this.isPlaying = true;
      log.info('Ambient sound started', { soundType, volume: this.volume });
    } catch (error) {
      log.error('Failed to create ambient sound', error);
    }
  }

  /**
   * Stop all ambient sounds with a gentle fade out.
   */
  stop(): void {
    if (!this.isPlaying || !this.context || !this.masterGain) {
      this.currentSound = 'silence';
      this.isPlaying = false;
      return;
    }

    const ctx = this.context;

    // Fade out
    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE_DURATION_S);

    // Clean up nodes after fade
    setTimeout(
      () => {
        this.stopNodes();
        this.isPlaying = false;
        this.currentSound = 'silence';
      },
      FADE_DURATION_S * 1000 + 100
    );

    log.info('Ambient sound stopping');
  }

  /**
   * Set volume (0-1). Applied immediately with short ramp.
   */
  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.context && this.isPlaying) {
      this.masterGain.gain.cancelScheduledValues(this.context.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(this.volume, this.context.currentTime + 0.1);
    }
  }

  /**
   * Get the currently playing sound type.
   */
  getCurrentSound(): AmbientSoundType {
    return this.currentSound;
  }

  /**
   * Check if ambient sound is currently active.
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Clean up all resources. Call when component unmounts.
   */
  dispose(): void {
    this.stopNodes();
    if (this.context && this.context.state !== 'closed') {
      this.context.close().catch(() => {});
    }
    this.context = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.currentSound = 'silence';
    log.debug('Ambient sound service disposed');
  }

  // ===========================================================================
  // SOUND GENERATORS
  // ===========================================================================

  /**
   * Rain: White noise through a low-pass filter with subtle modulation.
   */
  private createRain(ctx: AudioContext): void {
    // Create white noise buffer
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    // Low-pass filter for rain character
    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.value = 2500;
    lpFilter.Q.value = 0.7;

    // Subtle high-pass to remove rumble
    const hpFilter = ctx.createBiquadFilter();
    hpFilter.type = 'highpass';
    hpFilter.frequency.value = 200;
    hpFilter.Q.value = 0.3;

    // LFO for subtle volume variation (rain intensity)
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08; // Very slow modulation
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain);
    lfoGain.connect(lpFilter.frequency);

    noise.connect(hpFilter);
    hpFilter.connect(lpFilter);
    lpFilter.connect(this.masterGain!);

    noise.start();
    lfo.start();

    this.activeNodes.push(noise, lpFilter, hpFilter, lfo, lfoGain);
  }

  /**
   * Summer Night: Brown noise base + subtle crickets (high-frequency chirps).
   */
  private createSummerNight(ctx: AudioContext): void {
    // Brown noise base (warm, low)
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);

    // Brown noise: integrate white noise
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.value = 800;
    lpFilter.Q.value = 0.5;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.6;

    noise.connect(lpFilter);
    lpFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain!);

    // Cricket-like chirps: high sine oscillator modulated by an envelope
    const cricketOsc = ctx.createOscillator();
    cricketOsc.type = 'sine';
    cricketOsc.frequency.value = 4200;

    const cricketGain = ctx.createGain();
    cricketGain.gain.value = 0;

    // Modulate the cricket volume with a square-ish LFO
    const cricketLfo = ctx.createOscillator();
    cricketLfo.type = 'square';
    cricketLfo.frequency.value = 7; // Chirp rate

    const cricketLfoGain = ctx.createGain();
    cricketLfoGain.gain.value = 0.04;

    const cricketMasterGain = ctx.createGain();
    cricketMasterGain.gain.value = 0.15;

    // On/off pulsing for cricket
    const cricketPulse = ctx.createOscillator();
    cricketPulse.type = 'sine';
    cricketPulse.frequency.value = 0.3; // Slow on/off
    const cricketPulseGain = ctx.createGain();
    cricketPulseGain.gain.value = 0.08;

    cricketLfo.connect(cricketLfoGain);
    cricketLfoGain.connect(cricketGain.gain);

    cricketPulse.connect(cricketPulseGain);
    cricketPulseGain.connect(cricketMasterGain.gain);

    cricketOsc.connect(cricketGain);
    cricketGain.connect(cricketMasterGain);
    cricketMasterGain.connect(this.masterGain!);

    noise.start();
    cricketOsc.start();
    cricketLfo.start();
    cricketPulse.start();

    this.activeNodes.push(
      noise,
      lpFilter,
      noiseGain,
      cricketOsc,
      cricketGain,
      cricketLfo,
      cricketLfoGain,
      cricketMasterGain,
      cricketPulse,
      cricketPulseGain
    );
  }

  /**
   * Ocean Waves: Noise with slow LFO-modulated low-pass filter for wave effect.
   */
  private createOcean(ctx: AudioContext): void {
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    // Low-pass filter with LFO for wave motion
    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.value = 500;
    lpFilter.Q.value = 1.0;

    // Wave LFO - slow sweeping
    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.value = 0.1; // One wave every ~10 seconds
    const waveLfoGain = ctx.createGain();
    waveLfoGain.gain.value = 400;

    waveLfo.connect(waveLfoGain);
    waveLfoGain.connect(lpFilter.frequency);

    // Volume LFO to simulate wave crashing/receding
    const volLfo = ctx.createOscillator();
    volLfo.type = 'sine';
    volLfo.frequency.value = 0.1;
    const volLfoGain = ctx.createGain();
    volLfoGain.gain.value = 0.3;

    const outputGain = ctx.createGain();
    outputGain.gain.value = 0.5;

    volLfo.connect(volLfoGain);
    volLfoGain.connect(outputGain.gain);

    noise.connect(lpFilter);
    lpFilter.connect(outputGain);
    outputGain.connect(this.masterGain!);

    noise.start();
    waveLfo.start();
    volLfo.start();

    this.activeNodes.push(noise, lpFilter, waveLfo, waveLfoGain, volLfo, volLfoGain, outputGain);
  }

  /**
   * Wind: Band-pass filtered noise with slow frequency sweeping.
   */
  private createWind(ctx: AudioContext): void {
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    // Bandpass filter for wind character
    const bpFilter = ctx.createBiquadFilter();
    bpFilter.type = 'bandpass';
    bpFilter.frequency.value = 600;
    bpFilter.Q.value = 0.5;

    // Slow frequency sweep for gusting effect
    const sweepLfo = ctx.createOscillator();
    sweepLfo.type = 'sine';
    sweepLfo.frequency.value = 0.05;
    const sweepGain = ctx.createGain();
    sweepGain.gain.value = 300;

    sweepLfo.connect(sweepGain);
    sweepGain.connect(bpFilter.frequency);

    // Volume modulation for gusts
    const gustLfo = ctx.createOscillator();
    gustLfo.type = 'sine';
    gustLfo.frequency.value = 0.15;
    const gustGain = ctx.createGain();
    gustGain.gain.value = 0.15;

    const outputGain = ctx.createGain();
    outputGain.gain.value = 0.7;

    gustLfo.connect(gustGain);
    gustGain.connect(outputGain.gain);

    noise.connect(bpFilter);
    bpFilter.connect(outputGain);
    outputGain.connect(this.masterGain!);

    noise.start();
    sweepLfo.start();
    gustLfo.start();

    this.activeNodes.push(noise, bpFilter, sweepLfo, sweepGain, gustLfo, gustGain, outputGain);
  }

  // ===========================================================================
  // INTERNAL
  // ===========================================================================

  private stopNodes(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Node may already be disconnected
      }
    }
    this.activeNodes = [];
  }
}

/** Singleton instance */
export const ambientSoundService = new AmbientSoundService();
