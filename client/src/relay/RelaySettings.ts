import { DEFAULT_BUS_VOLUMES } from '../audio/mixer.js';
import type { AudioBus } from '../audio/mixer.js';

export interface RelaySettings {
  sensitivity: number;
  fov: number;
  reducedMotion: boolean;
  renderScale: 'low' | 'medium' | 'high';
  headBob: boolean;
  cameraSway: boolean;
  flashingReduction: boolean;
  subtitles: boolean;
  directionalCaptions: boolean;
  busVolumes: Record<AudioBus, number>;
}

interface SettingsStorage {
  getItem?: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
}

export const RELAY_SETTINGS_KEY = 'dead-air-relay-settings-v1';

export const DEFAULT_RELAY_SETTINGS: RelaySettings = {
  sensitivity: 0.0022,
  fov: 68,
  reducedMotion: false,
  renderScale: 'medium',
  headBob: true,
  cameraSway: true,
  flashingReduction: false,
  subtitles: true,
  directionalCaptions: false,
  busVolumes: { ...DEFAULT_BUS_VOLUMES },
};

const clamp = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;

const bool = (value: unknown, fallback: boolean): boolean => typeof value === 'boolean' ? value : fallback;

function browserStorage(): SettingsStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function loadRelaySettings(storage: SettingsStorage | null = browserStorage()): RelaySettings {
  if (!storage) return { ...DEFAULT_RELAY_SETTINGS, busVolumes: { ...DEFAULT_RELAY_SETTINGS.busVolumes } };
  try {
    const raw = storage.getItem?.(RELAY_SETTINGS_KEY) ?? null;
    if (!raw) return { ...DEFAULT_RELAY_SETTINGS, reducedMotion: prefersReducedMotion(), busVolumes: { ...DEFAULT_RELAY_SETTINGS.busVolumes } };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_RELAY_SETTINGS, busVolumes: { ...DEFAULT_RELAY_SETTINGS.busVolumes } };
    const value = parsed as Partial<RelaySettings>;
    const renderScale = value.renderScale === 'low' || value.renderScale === 'high' || value.renderScale === 'medium'
      ? value.renderScale
      : DEFAULT_RELAY_SETTINGS.renderScale;
    const storedVolumes: Partial<Record<AudioBus, number>> = value.busVolumes && typeof value.busVolumes === 'object'
      ? value.busVolumes
      : {};
    const busVolumes = { ...DEFAULT_RELAY_SETTINGS.busVolumes };
    for (const bus of Object.keys(busVolumes) as AudioBus[]) {
      busVolumes[bus] = clamp(storedVolumes[bus], 0, 1, busVolumes[bus]);
    }
    return {
      sensitivity: clamp(value.sensitivity, 0.0008, 0.005, DEFAULT_RELAY_SETTINGS.sensitivity),
      fov: clamp(value.fov, 55, 85, DEFAULT_RELAY_SETTINGS.fov),
      reducedMotion: bool(value.reducedMotion, DEFAULT_RELAY_SETTINGS.reducedMotion),
      renderScale,
      headBob: bool(value.headBob, DEFAULT_RELAY_SETTINGS.headBob),
      cameraSway: bool(value.cameraSway, DEFAULT_RELAY_SETTINGS.cameraSway),
      flashingReduction: bool(value.flashingReduction, DEFAULT_RELAY_SETTINGS.flashingReduction),
      subtitles: bool(value.subtitles, DEFAULT_RELAY_SETTINGS.subtitles),
      directionalCaptions: bool(value.directionalCaptions, DEFAULT_RELAY_SETTINGS.directionalCaptions),
      busVolumes,
    };
  } catch {
    return { ...DEFAULT_RELAY_SETTINGS, busVolumes: { ...DEFAULT_RELAY_SETTINGS.busVolumes } };
  }
}

export function saveRelaySettings(settings: RelaySettings, storage: SettingsStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.setItem?.(RELAY_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable in private or embedded browsing contexts.
  }
}
