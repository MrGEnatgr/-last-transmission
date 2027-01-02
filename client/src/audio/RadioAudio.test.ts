import { describe, expect, it } from 'vitest';
import { speechWatchdogDurationMs } from './RadioAudio.js';

describe('RadioAudio speech watchdog', () => {
  it('does not cut off long survivor dialogue at eight seconds', () => {
    expect(speechWatchdogDurationMs('x'.repeat(600))).toBeGreaterThan(8_000);
    expect(speechWatchdogDurationMs('x'.repeat(600))).toBeLessThanOrEqual(60_000);
  });

  it('keeps short lines responsive and bounded', () => {
    expect(speechWatchdogDurationMs('Control?')).toBeGreaterThanOrEqual(8_000);
    expect(speechWatchdogDurationMs('')).toBeLessThanOrEqual(60_000);
  });
});
