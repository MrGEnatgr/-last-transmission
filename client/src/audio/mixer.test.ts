import { describe, expect, it } from 'vitest';
import { AUDIO_BUSES, DEFAULT_BUS_VOLUMES, volumeToGain } from './mixer.js';

describe('audio bus mixer', () => {
  it('exposes the complete M4 bus set', () => {
    expect(AUDIO_BUSES).toEqual([
      'master',
      'environment',
      'weather',
      'electrical',
      'radio',
      'survivor',
      'movement',
      'interaction',
      'horror',
      'accessibility',
    ]);
  });

  it('maps normalized volume through a perceptual curve', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(0.5)).toBe(0.25);
    expect(volumeToGain(1)).toBe(1);
  });

  it('clamps invalid and out-of-range volume values', () => {
    expect(volumeToGain(-1)).toBe(0);
    expect(volumeToGain(2)).toBe(1);
    expect(volumeToGain(Number.NaN)).toBe(0);
    expect(volumeToGain(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('defines a bounded default for every bus', () => {
    for (const bus of AUDIO_BUSES) {
      expect(DEFAULT_BUS_VOLUMES[bus]).toBeGreaterThanOrEqual(0);
      expect(DEFAULT_BUS_VOLUMES[bus]).toBeLessThanOrEqual(1);
    }
  });
});
