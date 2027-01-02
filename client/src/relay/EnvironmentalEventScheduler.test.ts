import { describe, expect, it } from 'vitest';
import { EnvironmentalEventScheduler } from './EnvironmentalEventScheduler.js';
import type { EnvironmentalSample } from './EnvironmentalDynamics.js';

const sample = (overrides: Partial<EnvironmentalSample> = {}): EnvironmentalSample => ({
  tubeA: 0.9,
  tubeB: 0.9,
  fixtureVibration: 0.02,
  lampInstability: 0,
  stormIntensity: 0.5,
  antennaSignal: 0.6,
  interference: 0.05,
  ...overrides,
});

describe('EnvironmentalEventScheduler', () => {
  it('is deterministic and silent while paused', () => {
    const first = new EnvironmentalEventScheduler({ seed: 9 });
    const second = new EnvironmentalEventScheduler({ seed: 9 });
    const a = [];
    const b = [];
    for (let tick = 0; tick < 100; tick += 1) {
      a.push(...first.update(0.25, 'normal', sample(), false));
      b.push(...second.update(0.25, 'normal', sample(), false));
    }
    expect(a).toEqual(b);
    expect(first.update(1, 'normal', sample(), true)).toEqual([]);
  });

  it('does not fill every moment with noise', () => {
    const scheduler = new EnvironmentalEventScheduler({ seed: 4 });
    const events = Array.from({ length: 240 }, () => scheduler.update(0.25, 'normal', sample(), false)).flat();
    expect(events.length).toBeGreaterThan(0);
    expect(events.length).toBeLessThan(8);
  });

  it('only schedules ballast ignition during unstable or restored power', () => {
    const scheduler = new EnvironmentalEventScheduler({ seed: 2 });
    const normal = Array.from({ length: 200 }, () => scheduler.update(0.25, 'normal', sample({ fixtureVibration: 1 }), false)).flat();
    expect(normal.map((event) => event.effect)).not.toContain('ballast-ignition');
    const unstable = Array.from({ length: 200 }, () => scheduler.update(0.25, 'unstable', sample({ fixtureVibration: 1 }), false)).flat();
    expect(unstable.map((event) => event.effect)).toContain('ballast-ignition');
  });

  it('uses storm intensity for wind pressure and enforces cooldowns', () => {
    const scheduler = new EnvironmentalEventScheduler({ seed: 7 });
    const events = Array.from({ length: 400 }, () => scheduler.update(0.25, 'blackout', sample({ stormIntensity: 0.95 }), false)).flat();
    expect(events.map((event) => event.effect)).toContain('wind-pressure');
    const windTimes = events.map((event) => event.effect);
    expect(windTimes.filter((effect) => effect === 'wind-pressure').length).toBeLessThanOrEqual(4);
  });

  it('resets all cooldown state', () => {
    const scheduler = new EnvironmentalEventScheduler({ seed: 5 });
    scheduler.update(10, 'normal', sample({ stormIntensity: 1 }), false);
    scheduler.reset();
    expect(scheduler.snapshot().fired).toEqual({});
  });
});
