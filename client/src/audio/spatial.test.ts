import { describe, expect, it } from 'vitest';
import {
  OneShotGate,
  distanceGain,
  occlusionCutoff,
  occlusionGain,
} from './spatial.js';

describe('spatial audio helpers', () => {
  it('keeps sources at reference distance unchanged and attenuates with distance', () => {
    expect(distanceGain(0)).toBe(1);
    expect(distanceGain(1)).toBe(1);
    expect(distanceGain(3)).toBeLessThan(1);
    expect(distanceGain(10)).toBeLessThan(distanceGain(3));
  });

  it('handles invalid distances and spatial parameters safely', () => {
    expect(distanceGain(Number.NaN)).toBe(0);
    expect(distanceGain(Number.POSITIVE_INFINITY)).toBe(0);
    expect(distanceGain(3, Number.NaN, Number.NaN)).toBe(distanceGain(3));
    expect(distanceGain(3, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(distanceGain(3));
  });

  it('turns occlusion into conservative gain and filtering', () => {
    expect(occlusionGain(0)).toBe(1);
    expect(occlusionGain(0.5)).toBeCloseTo(0.675);
    expect(occlusionGain(1)).toBeCloseTo(0.35);
    expect(occlusionGain(2)).toBe(occlusionGain(1));
    expect(occlusionCutoff(0)).toBe(12_000);
    expect(occlusionCutoff(1)).toBe(600);
    expect(occlusionCutoff(0.5)).toBeLessThan(occlusionCutoff(0));
  });

  it('rejects an identical one-shot until its authored duration elapses', () => {
    const gate = new OneShotGate();

    expect(gate.tryStart('knock', 1, 10)).toBe(true);
    expect(gate.tryStart('knock', 1, 10.5)).toBe(false);
    expect(gate.tryStart('footstep', 0.2, 10.5)).toBe(true);
    expect(gate.tryStart('knock', 1, 11)).toBe(true);
  });

  it('releases a key early and clears all keys on teardown', () => {
    const gate = new OneShotGate();

    expect(gate.tryStart('radio-close', 0.4, 0)).toBe(true);
    gate.release('radio-close');
    expect(gate.tryStart('radio-close', 0.4, 0.1)).toBe(true);
    gate.clear();
    expect(gate.tryStart('radio-close', 0.4, 0.2)).toBe(true);
  });
});
