import { describe, expect, it } from 'vitest';
import { EnvironmentalDynamics } from './EnvironmentalDynamics.js';

describe('EnvironmentalDynamics', () => {
  it('keeps normal lighting subtle and bounded', () => {
    const dynamics = new EnvironmentalDynamics();
    for (let elapsed = 0; elapsed < 30; elapsed += 0.1) {
      const sample = dynamics.sample('normal', elapsed);
      expect(sample.tubeA).toBeGreaterThanOrEqual(0.89);
      expect(sample.tubeB).toBeGreaterThanOrEqual(0.89);
      expect(sample.fixtureVibration).toBeLessThan(0.05);
      expect(sample.lampInstability).toBeLessThan(0.1);
    }
  });

  it('adds ballast vibration and dip behavior under unstable power', () => {
    const dynamics = new EnvironmentalDynamics();
    const samples = Array.from({ length: 200 }, (_, index) => dynamics.sample('unstable', index * 0.05));
    expect(Math.max(...samples.map((sample) => sample.fixtureVibration))).toBeGreaterThan(0.5);
    expect(Math.min(...samples.map((sample) => sample.tubeA))).toBeLessThan(0.5);
  });

  it('fails the second tube independently during brownout', () => {
    const sample = new EnvironmentalDynamics().sample('brownout', 4);
    expect(sample.tubeA).toBeGreaterThan(sample.tubeB);
    expect(sample.tubeB).toBeLessThan(0.2);
  });

  it('delays tube startup after restoration', () => {
    const dynamics = new EnvironmentalDynamics();
    expect(dynamics.sample('restored', 0.2).tubeA).toBeLessThan(0.2);
    expect(dynamics.sample('restored', 0.2).tubeB).toBeLessThan(0.05);
    expect(dynamics.sample('restored', 2).tubeA).toBeGreaterThan(0.9);
  });

  it('keeps storm and antenna activity alive while interior power is dead', () => {
    const sample = new EnvironmentalDynamics().sample('blackout', 12);
    expect(sample.tubeA).toBe(0);
    expect(sample.tubeB).toBe(0);
    expect(sample.lampInstability).toBe(0);
    expect(sample.stormIntensity).toBeGreaterThan(0);
    expect(sample.antennaSignal).toBeGreaterThan(0);
  });

  it('suppresses vibration and sharp instability in reduced-motion mode', () => {
    const dynamics = new EnvironmentalDynamics();
    const normal = dynamics.sample('unstable', 1.3);
    const reduced = dynamics.sample('unstable', 1.3, true);
    expect(reduced.fixtureVibration).toBeLessThan(normal.fixtureVibration);
    expect(reduced.lampInstability).toBeLessThan(normal.lampInstability);
  });

  it('reduces sharp flicker when flashing reduction is enabled', () => {
    const dynamics = new EnvironmentalDynamics();
    const normal = dynamics.sample('brownout', 1.1, false, false);
    const reduced = dynamics.sample('brownout', 1.1, false, true);
    expect(reduced.tubeA).toBeCloseTo(0.24);
    expect(reduced.lampInstability).toBeLessThan(normal.lampInstability);
  });

  it('is deterministic and varies storm intensity over time', () => {
    const first = new EnvironmentalDynamics();
    const second = new EnvironmentalDynamics();
    const values = Array.from({ length: 100 }, (_, index) => first.sample('normal', index * 0.2).stormIntensity);
    expect(values).toEqual(Array.from({ length: 100 }, (_, index) => second.sample('normal', index * 0.2).stormIntensity));
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.1);
  });
});
