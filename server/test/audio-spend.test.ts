import { describe, expect, it } from 'vitest';
import {
  SpendGuard,
  billableCharacters,
  estimateAsrCostCny,
  estimateGenCostCny,
  estimateTtsCostCny,
} from '../src/audio/spend.js';

describe('audio cost estimation', () => {
  it('counts English, Chinese, Japanese, and punctuation using documented weights', () => {
    expect(billableCharacters('Dead air 1998!')).toBe(14);
    expect(billableCharacters('死')).toBe(3);
    expect(billableCharacters('あ')).toBe(2.5);
  });

  it('estimates TTS, Gen, and ASR Max costs from official rates', () => {
    expect(estimateTtsCostCny('abc')).toBeCloseTo(285 / 1_000_000, 10);
    expect(estimateGenCostCny('abc')).toBeCloseTo(285 / 1_000_000, 10);
    expect(estimateAsrCostCny(60_000)).toBeCloseTo(0.125, 10);
  });
});

describe('SpendGuard', () => {
  it('rejects a request above the per-request limit before dispatch', () => {
    const guard = new SpendGuard(0.01, 1);
    expect(() => guard.reserve(0.02)).toThrow(/per-request/i);
    expect(guard.snapshot().spentCny).toBe(0);
  });

  it('enforces the process-total limit and releases failed reservations', () => {
    const guard = new SpendGuard(0.1, 0.15);
    const reservation = guard.reserve(0.1);
    expect(() => guard.reserve(0.1)).toThrow(/total/i);
    reservation.release();
    expect(guard.snapshot().spentCny).toBe(0);
    expect(() => guard.reserve(0.1)).not.toThrow();
  });

  it('commits spend only after a successful provider call', () => {
    const guard = new SpendGuard(0.1, 1);
    const reservation = guard.reserve(0.1);
    reservation.commit();
    expect(guard.snapshot().spentCny).toBe(0.1);
    expect(guard.snapshot().reservedCny).toBe(0);
  });
});
