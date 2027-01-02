import type { EnvironmentalSample } from './EnvironmentalDynamics.js';
import type { RelayPowerState } from './Displays.js';

export type EnvironmentalEffect = 'metal-contraction' | 'ballast-ignition' | 'wind-pressure' | 'radio-static';

export interface EnvironmentalEvent {
  effect: EnvironmentalEffect;
  intensity: number;
}

interface Candidate {
  effect: EnvironmentalEffect;
  chancePerSecond: number;
  cooldown: number;
  intensity: number;
  eligible: (power: RelayPowerState, sample: EnvironmentalSample) => boolean;
}

const CANDIDATES: Candidate[] = [
  {
    effect: 'metal-contraction', chancePerSecond: 0.03, cooldown: 18, intensity: 0.45,
    eligible: () => true,
  },
  {
    effect: 'ballast-ignition', chancePerSecond: 0.09, cooldown: 14, intensity: 0.8,
    eligible: (power, sample) => (power === 'unstable' || power === 'restored') && sample.fixtureVibration > 0.08,
  },
  {
    effect: 'wind-pressure', chancePerSecond: 0.045, cooldown: 16, intensity: 0.9,
    eligible: (_power, sample) => sample.stormIntensity > 0.7,
  },
  {
    effect: 'radio-static', chancePerSecond: 0.035, cooldown: 20, intensity: 0.55,
    eligible: (_power, sample) => sample.interference > 0.12,
  },
];

export class EnvironmentalEventScheduler {
  private randomState: number;
  private readonly seed: number;
  private elapsed = 0;
  private lastFired: Partial<Record<EnvironmentalEffect, number>> = {};
  private fired: Partial<Record<EnvironmentalEffect, number>> = {};

  constructor(options: { seed?: number } = {}) {
    this.seed = (options.seed ?? 451) >>> 0;
    this.randomState = this.seed;
  }

  update(dt: number, power: RelayPowerState, sample: EnvironmentalSample, paused: boolean): EnvironmentalEvent[] {
    if (paused || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 1);
    this.elapsed += step;
    const events: EnvironmentalEvent[] = [];
    for (const candidate of CANDIDATES) {
      if (!candidate.eligible(power, sample)) continue;
      const last = this.lastFired[candidate.effect] ?? -Infinity;
      if (this.elapsed - last < candidate.cooldown) continue;
      if (this.nextRandom() > candidate.chancePerSecond * step) continue;
      this.lastFired[candidate.effect] = this.elapsed;
      this.fired[candidate.effect] = (this.fired[candidate.effect] ?? 0) + 1;
      events.push({ effect: candidate.effect, intensity: candidate.intensity });
      break;
    }
    return events;
  }

  snapshot(): { elapsed: number; fired: Partial<Record<EnvironmentalEffect, number>> } {
    return { elapsed: this.elapsed, fired: { ...this.fired } };
  }

  reset(): void {
    this.randomState = this.seed;
    this.elapsed = 0;
    this.lastFired = {};
    this.fired = {};
  }

  private nextRandom(): number {
    this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return this.randomState / 4294967296;
  }
}
