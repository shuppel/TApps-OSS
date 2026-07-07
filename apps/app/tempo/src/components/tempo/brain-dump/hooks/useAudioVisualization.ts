/**
 * Audio Visualization Hook
 *
 * Provides real-time audio level data from the microphone for visual feedback.
 * Uses Web Audio API AnalyserNode to get audio amplitude.
 *
 * Design Philosophy:
 * - Minimal footprint - only captures audio levels, not full audio
 * - Smooth animation-ready output (0-1 normalized)
 * - Automatic cleanup on unmount
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onCleanup } from 'solid-js';
import { logger } from '@shared/auth';

const log = logger.create('AudioVisualization');

export interface UseAudioVisualizationReturn {
  /** Current audio level (0-1, smoothed for animation) */
  audioLevel: () => number;
  /** Whether audio capture is active */
  isCapturing: () => boolean;
  /** Start capturing audio levels */
  start: () => Promise<boolean>;
  /** Stop capturing and cleanup */
  stop: () => void;
  /** Error state if capture failed */
  error: () => string | null;
}

export function useAudioVisualization(): UseAudioVisualizationReturn {
  const [audioLevel, setAudioLevel] = createSignal(0);
  const [isCapturing, setIsCapturing] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let mediaStream: MediaStream | null = null;
  let animationFrame: number | null = null;
  let dataArray: Uint8Array<ArrayBuffer> | null = null;

  /**
   * Start capturing audio levels from microphone
   */
  const start = async (): Promise<boolean> => {
    if (isCapturing()) return true;

    try {
      // Request microphone access
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Create audio context and analyser
      audioContext = new AudioContext();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;

      const source = audioContext.createMediaStreamSource(mediaStream);
      source.connect(analyser);

      dataArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      setIsCapturing(true);
      setError(null);

      updateLevel();

      log.info('Audio visualization started');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to access microphone';
      log.error('Failed to start audio visualization', err);
      setError(message);
      return false;
    }
  };

  /**
   * Animation loop - reads frequency data and derives a 0-1 audio level.
   * Focuses on lower frequency bins where voice energy concentrates (85-255 Hz).
   */
  const updateLevel = () => {
    if (!analyser || !dataArray || !isCapturing()) return;

    analyser.getByteFrequencyData(dataArray);

    // Voice energy concentrates in lower bins (roughly 85-255 Hz)
    const voiceBins = new Uint8Array(dataArray.buffer, 0, 32);
    let sum = 0;
    for (let i = 0; i < voiceBins.length; i++) {
      sum += voiceBins[i];
    }
    const average = sum / voiceBins.length;

    // Normalize to 0-1 with amplification for visual responsiveness
    const normalized = Math.min(1, (average / 128) * 1.5);

    setAudioLevel(normalized);

    animationFrame = requestAnimationFrame(updateLevel);
  };

  /**
   * Stop capturing and release all resources
   */
  const stop = () => {
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }

    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }

    if (audioContext) {
      audioContext.close().catch(() => {});
      audioContext = null;
    }

    analyser = null;
    dataArray = null;

    setIsCapturing(false);
    setAudioLevel(0);

    log.info('Audio visualization stopped');
  };

  onCleanup(stop);

  return {
    audioLevel,
    isCapturing,
    start,
    stop,
    error,
  };
}
