import { describe, expect, it } from 'vitest';
import { DEFAULT_RELAY_SETTINGS, loadRelaySettings, saveRelaySettings } from './RelaySettings.js';

const storage = (value: string | null = null) => ({ getItem: () => value });

describe('RelaySettings', () => {
  it('provides safe defaults for every accessibility control', () => {
    expect(DEFAULT_RELAY_SETTINGS.reducedMotion).toBe(false);
    expect(DEFAULT_RELAY_SETTINGS.headBob).toBe(true);
    expect(DEFAULT_RELAY_SETTINGS.cameraSway).toBe(true);
    expect(DEFAULT_RELAY_SETTINGS.flashingReduction).toBe(false);
    expect(DEFAULT_RELAY_SETTINGS.subtitles).toBe(true);
    expect(DEFAULT_RELAY_SETTINGS.directionalCaptions).toBe(false);
  });

  it('loads persisted values and clamps numeric ranges', () => {
    const settings = loadRelaySettings(storage(JSON.stringify({
      sensitivity: 99,
      fov: 10,
      renderScale: 'invalid',
      headBob: false,
      directionalCaptions: true,
    })));
    expect(settings.sensitivity).toBe(0.005);
    expect(settings.fov).toBe(55);
    expect(settings.renderScale).toBe('medium');
    expect(settings.headBob).toBe(false);
    expect(settings.directionalCaptions).toBe(true);
  });

  it('falls back to defaults for malformed storage', () => {
    expect(loadRelaySettings(storage('{not json'))).toEqual(DEFAULT_RELAY_SETTINGS);
    expect(loadRelaySettings(storage('null'))).toEqual(DEFAULT_RELAY_SETTINGS);
  });

  it('merges partial settings with defaults and writes valid JSON', () => {
    const settings = { ...DEFAULT_RELAY_SETTINGS, subtitles: false, fov: 75 };
    const writes: Array<[string, string]> = [];
    saveRelaySettings(settings, { setItem: (key, value) => writes.push([key, value]) });
    expect(writes[0][0]).toBe('dead-air-relay-settings-v1');
    expect(JSON.parse(writes[0][1])).toEqual(settings);
  });
});
