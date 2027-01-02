import type { RelayPowerState } from './Displays.js';

export interface EnvironmentalSample {
  tubeA: number;
  tubeB: number;
  fixtureVibration: number;
  lampInstability: number;
  stormIntensity: number;
  antennaSignal: number;
  interference: number;
}

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export class EnvironmentalDynamics {
  sample(power: RelayPowerState, elapsed: number, reducedMotion = false, flashingReduction = false): EnvironmentalSample {
    const stormIntensity = clamp(0.56 + Math.sin(elapsed * 0.113) * 0.22 + Math.sin(elapsed * 0.037 + 1.7) * 0.14, 0.18, 0.96);
    const powered = power === 'normal' || power === 'restored';
    const antennaSignal = clamp(0.58 + Math.sin(elapsed * 0.47) * 0.18 + Math.sin(elapsed * 1.31) * 0.08, 0.2, 0.95);
    const motionScale = reducedMotion ? 0.15 : flashingReduction ? 0.45 : 1;
    const flickerScale = flashingReduction ? 0.2 : 1;

    let tubeA = 0;
    let tubeB = 0;
    let fixtureVibration = 0;
    let lampInstability = 0;
    let interference = powered ? 0.025 : 0.16;

    if (power === 'normal') {
      const dip = Math.sin(elapsed * 7.1) > 0.94 ? 0.06 : 0;
      tubeA = 0.96 - dip;
      tubeB = 0.92 - dip * 0.5;
      fixtureVibration = (0.012 + Math.max(0, Math.sin(elapsed * 13.7)) * 0.018) * motionScale;
      lampInstability = Math.max(0, Math.sin(elapsed * 0.73) - 0.965) * 0.35 * motionScale;
    } else if (power === 'unstable') {
      const wave = clamp(Math.max(0, Math.sin(elapsed * 23)) * 0.75 + Math.max(0, Math.sin(elapsed * 7.1)) * 0.25);
      const dip = wave > 0.72 ? (flashingReduction ? 0.72 : 0.42) : 1;
      tubeA = 0.62 * dip;
      tubeB = 0.42 * dip;
      fixtureVibration = (0.2 + wave * 0.65) * motionScale;
      lampInstability = wave * 0.55 * motionScale;
      interference = 0.18 + wave * 0.32;
    } else if (power === 'brownout') {
      tubeA = flashingReduction ? 0.24 : 0.24 + (Math.sin(elapsed * 31) > 0.2 ? 0.16 : 0.01);
      tubeB = 0.035;
      fixtureVibration = 0.08 * motionScale;
      lampInstability = 0.12 * motionScale * flickerScale;
      interference = 0.42;
    } else if (power === 'restored') {
      const ignition = clamp(elapsed / 1.8);
      tubeA = 0.95 * ignition;
      tubeB = elapsed < 1 ? 0.03 : 0.78 * clamp((elapsed - 1) / 0.8);
      fixtureVibration = (1 - ignition) * 0.12 * motionScale;
      interference = 0.08 * (1 - ignition) + 0.025;
    } else if (power === 'emergency') {
      interference = 0.22;
    }

    return {
      tubeA: clamp(tubeA),
      tubeB: clamp(tubeB),
      fixtureVibration: clamp(fixtureVibration),
      lampInstability: clamp(lampInstability),
      stormIntensity,
      antennaSignal,
      interference: clamp(interference),
    };
  }
}
