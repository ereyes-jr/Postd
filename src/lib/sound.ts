/**
 * Tactile Web Audio sound effects engine for Project Snoops.
 * Generates warm, subtle paper, seal, light-tap, and gift-card slide textures
 * routed through a DynamicsCompressorNode and master GainNode without harsh beeps.
 */

import { useSyncExternalStore } from "react";

let sharedAudioCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
let masterCompressorNode: DynamicsCompressorNode | null = null;
let masterVolume = 0.5;
let soundCheckEnabled = true;
const volumeListeners = new Set<() => void>();
const soundCheckListeners = new Set<() => void>();
const loudnessGainCache = new Map<string, number>();

export function subscribeMasterVolume(listener: () => void): () => void {
  volumeListeners.add(listener);
  return () => {
    volumeListeners.delete(listener);
  };
}

export function useMasterVolume(): number {
  return useSyncExternalStore(
    subscribeMasterVolume,
    () => masterVolume,
    () => 0.5,
  );
}

export function subscribeSoundCheck(listener: () => void): () => void {
  soundCheckListeners.add(listener);
  return () => {
    soundCheckListeners.delete(listener);
  };
}

export function getSoundCheckEnabled(): boolean {
  return soundCheckEnabled;
}

export function setSoundCheckEnabled(enabled: boolean): boolean {
  soundCheckEnabled = enabled;
  for (const listener of soundCheckListeners) {
    listener();
  }
  return soundCheckEnabled;
}

export function useSoundCheck(): boolean {
  return useSyncExternalStore(
    subscribeSoundCheck,
    () => soundCheckEnabled,
    () => true,
  );
}

export function dbToLinearGain(db: number): number {
  return Math.pow(10, db / 20);
}

/**
 * Sound Check loudness analyzer (-16 LUFS equivalent RMS normalization).
 * Fetches local MP3 or decoded custom audio, computes integrated RMS dBFS
 * ignoring near-silence frames, and returns a clamped linear gain factor.
 */
export async function analyzeAudioUrlSoundCheckGain(url: string): Promise<number> {
  const cached = loudnessGainCache.get(url);
  if (cached !== undefined) return cached;

  const ctx = getAudioContext();
  if (!ctx) return 1;

  try {
    const res = await fetch(url);
    if (!res.ok) return 1;
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);

    const channels = audioBuf.numberOfChannels;
    if (channels === 0 || audioBuf.length === 0) return 1;

    // Sample up to 20s evenly for fast analysis without blocking UI
    const step = Math.max(1, Math.floor(audioBuf.length / (audioBuf.sampleRate * 20)));
    let sumSq = 0;
    let activeSamples = 0;

    for (let ch = 0; ch < channels; ch++) {
      const data = audioBuf.getChannelData(ch);
      for (let i = 0; i < data.length; i += step) {
        const s = data[i];
        const abs = Math.abs(s);
        if (abs > 0.002) {
          sumSq += s * s;
          activeSamples++;
        }
      }
    }

    if (activeSamples < 16) {
      loudnessGainCache.set(url, 1);
      return 1;
    }

    const rms = Math.sqrt(sumSq / activeSamples);
    const dbFs = 20 * Math.log10(Math.max(1e-5, rms));
    // Target consistent cozy -16 LUFS-style RMS loudness, clamped safely
    const targetDb = -16;
    const adjustDb = Math.max(-12, Math.min(6, targetDb - dbFs));
    const gain = dbToLinearGain(adjustDb);
    loudnessGainCache.set(url, gain);
    return gain;
  } catch {
    return 1;
  }
}

export interface AudioSmartBgmAnalysis {
  durationSec: number;
  startSec: number;
  endSec: number;
  loopStartSec: number;
  reason: string;
}

/**
 * Analyzes actual audio RMS energy envelopes (100ms frames) via Web Audio API
 * to trim leading/trailing silence and suggest a seamless loop-return point.
 */
export async function analyzeAudioUrlSmartBgm(
  url: string,
): Promise<AudioSmartBgmAnalysis | null> {
  const ctx = getAudioContext();
  if (!ctx) return null;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    const dur = audioBuf.duration;
    if (!Number.isFinite(dur) || dur <= 4 || audioBuf.numberOfChannels === 0) {
      return null;
    }

    const sampleRate = audioBuf.sampleRate;
    const frameSamples = Math.max(1, Math.floor(sampleRate * 0.1));
    const data = audioBuf.getChannelData(0);
    const frameDbs: number[] = [];

    for (let offset = 0; offset + frameSamples <= data.length; offset += frameSamples) {
      let sumSq = 0;
      for (let i = 0; i < frameSamples; i++) {
        const s = data[offset + i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / frameSamples);
      frameDbs.push(20 * Math.log10(Math.max(1e-5, rms)));
    }

    if (frameDbs.length < 10) return null;

    const firstActiveIdx = frameDbs.findIndex((db) => db > -42);
    const revLastIdx = [...frameDbs].reverse().findIndex((db) => db > -34);
    const lastActiveIdx =
      revLastIdx >= 0 ? frameDbs.length - 1 - revLastIdx : frameDbs.length - 1;

    const startSec = Math.max(0, Math.floor((Math.max(0, firstActiveIdx) * 0.1)));
    const rawEnd = Math.ceil((lastActiveIdx + 1) * 0.1);
    const endSec = Math.max(startSec + 4, Math.min(Math.floor(dur), rawEnd));

    // Look for main body entry in the first 12s after start
    const sorted = [...frameDbs].sort((a, b) => a - b);
    const medianDb = sorted[Math.floor(sorted.length * 0.5)] ?? -24;
    const bodyThreshold = Math.max(-32, medianDb - 5);
    const maxIntroFrame = Math.min(frameDbs.length - 1, Math.floor(Math.min(12, dur * 0.2) * 10));

    let loopStartSec = startSec;
    for (let i = Math.max(firstActiveIdx + 10, 15); i <= maxIntroFrame; i++) {
      if (frameDbs[i] >= bodyThreshold) {
        loopStartSec = Math.round(i * 0.1);
        break;
      }
    }

    return {
      durationSec: Math.round(dur),
      startSec,
      endSec,
      loopStartSec,
      reason: `Waveform trimmed (${startSec}s → ${endSec}s) from real RMS envelope`,
    };
  } catch {
    return null;
  }
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function getSharedAudioContext(): AudioContext | null {
  return getAudioContext();
}

export function perceptualVolumeGain(linearVol: number): number {
  const v = Math.max(0, Math.min(1, linearVol));
  if (v <= 0) return 0;
  return Math.pow(v, 2.2);
}

export function getMasterOutputNode(): AudioNode | null {
  const ctx = getAudioContext();
  if (!ctx) return null;

  if (!masterCompressorNode || !masterGainNode) {
    masterCompressorNode = ctx.createDynamicsCompressor();
    masterCompressorNode.threshold.setValueAtTime(-16, ctx.currentTime);
    masterCompressorNode.knee.setValueAtTime(18, ctx.currentTime);
    masterCompressorNode.ratio.setValueAtTime(3.2, ctx.currentTime);
    masterCompressorNode.attack.setValueAtTime(0.005, ctx.currentTime);
    masterCompressorNode.release.setValueAtTime(0.2, ctx.currentTime);

    masterGainNode = ctx.createGain();
    masterGainNode.gain.setValueAtTime(
      perceptualVolumeGain(masterVolume) * 0.85,
      ctx.currentTime,
    );

    masterCompressorNode.connect(masterGainNode);
    masterGainNode.connect(ctx.destination);
  }

  return masterCompressorNode;
}

export function getMasterVolume(): number {
  return masterVolume;
}

export function setMasterVolume(volume: number): number {
  masterVolume = Math.max(0, Math.min(1, volume));
  const ctx = sharedAudioCtx;
  if (ctx && masterGainNode) {
    masterGainNode.gain.setTargetAtTime(
      perceptualVolumeGain(masterVolume) * 0.85,
      ctx.currentTime,
      0.025,
    );
  }
  for (const listener of volumeListeners) {
    listener();
  }
  return masterVolume;
}

function createFilteredNoiseBuffer(
  ctx: AudioContext,
  duration: number,
  shaping: (progress: number) => number,
): AudioBuffer {
  const count = Math.max(64, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // 1-pole smoothing gives warm paper texture rather than harsh static
  let last = 0;
  for (let i = 0; i < count; i++) {
    const raw = Math.random() * 2 - 1;
    last = last * 0.52 + raw * 0.48;
    data[i] = last * shaping(i / count);
  }
  return buffer;
}

/**
 * Tactile heavyweight cardstock rustle for fold drags and paper handling.
 */
export function playPaperRustle(intensity = 0.65): void {
  const ctx = getAudioContext();
  const dest = getMasterOutputNode();
  if (!ctx || !dest) return;

  const now = ctx.currentTime;
  const clamped = Math.max(0.15, Math.min(1, intensity));
  const duration = 0.16;

  const noise = ctx.createBufferSource();
  noise.buffer = createFilteredNoiseBuffer(
    ctx,
    duration,
    (p) => Math.sin(p * Math.PI) * (1 - p * 0.35),
  );

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1150 + clamped * 450, now);
  filter.frequency.exponentialRampToValueAtTime(640, now + duration);
  filter.Q.setValueAtTime(0.85, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.24 * clamped, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  noise.start(now);
  noise.stop(now + duration);
}

/**
 * Gentle warm muted harp / glass note when tapping string lights.
 */
const HARP_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

export function playBulbChime(bulbIndex: number): void {
  const ctx = getAudioContext();
  const dest = getMasterOutputNode();
  if (!ctx || !dest) return;

  const now = ctx.currentTime;
  const freq =
    HARP_SCALE_HZ[
      ((bulbIndex % HARP_SCALE_HZ.length) + HARP_SCALE_HZ.length) % HARP_SCALE_HZ.length
    ];

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2200, now);
  filter.frequency.exponentialRampToValueAtTime(750, now + 0.35);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.4);
}

/**
 * Soft ink shimmer cue when handwriting playback begins.
 */
export function playInkStartChime(): void {
  playPaperRustle(0.38);
}

/**
 * Crisp wax-seal break + smooth envelope card slide-out.
 */
export function playEnvelopeUnseal(): void {
  const ctx = getAudioContext();
  const dest = getMasterOutputNode();
  if (!ctx || !dest) return;

  const now = ctx.currentTime;

  // Soft wax seal break
  const pop = ctx.createOscillator();
  const popGain = ctx.createGain();
  pop.type = "sine";
  pop.frequency.setValueAtTime(175, now);
  pop.frequency.exponentialRampToValueAtTime(78, now + 0.085);
  popGain.gain.setValueAtTime(0.001, now);
  popGain.gain.linearRampToValueAtTime(0.2, now + 0.008);
  popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
  pop.connect(popGain);
  popGain.connect(dest);
  pop.start(now);
  pop.stop(now + 0.1);

  // Smooth extended paper glide as the card slides out sideways
  const glideDur = 0.42;
  const glideNoise = ctx.createBufferSource();
  glideNoise.buffer = createFilteredNoiseBuffer(ctx, glideDur, (p) =>
    Math.pow(Math.sin(p * Math.PI), 0.75),
  );
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1600, now + 0.06);
  filter.frequency.exponentialRampToValueAtTime(520, now + glideDur + 0.06);

  const glideGain = ctx.createGain();
  glideGain.gain.setValueAtTime(0.001, now + 0.05);
  glideGain.gain.linearRampToValueAtTime(0.24, now + 0.14);
  glideGain.gain.exponentialRampToValueAtTime(0.0001, now + glideDur + 0.06);

  glideNoise.connect(filter);
  filter.connect(glideGain);
  glideGain.connect(dest);
  glideNoise.start(now + 0.05);
  glideNoise.stop(now + glideDur + 0.07);
}

/**
 * Tactile glossy plastic / foil slide sound when moving or flipping a gift card insert.
 */
export function playGiftCardSlide(): void {
  const ctx = getAudioContext();
  const dest = getMasterOutputNode();
  if (!ctx || !dest) return;

  const now = ctx.currentTime;
  const dur = 0.14;
  const noise = ctx.createBufferSource();
  noise.buffer = createFilteredNoiseBuffer(ctx, dur, (p) => Math.sin(p * Math.PI));

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2200, now);
  filter.frequency.exponentialRampToValueAtTime(1100, now + dur);
  filter.Q.setValueAtTime(1.4, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  noise.start(now);
  noise.stop(now + dur);
}

/**
 * Warm muted acoustic harp arpeggio when opening the folded greeting card.
 */
export function playCardOpenChime(): void {
  playPaperRustle(0.6);
  const ctx = getAudioContext();
  const dest = getMasterOutputNode();
  if (!ctx || !dest) return;

  const now = ctx.currentTime;
  const notes = [392.0, 493.88, 587.33, 739.99]; // Gmaj7 soft warmth

  notes.forEach((freq, idx) => {
    const start = now + 0.05 + idx * 0.065;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1850, start);
    filter.frequency.exponentialRampToValueAtTime(580, start + 0.6);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.68);
  });
}
