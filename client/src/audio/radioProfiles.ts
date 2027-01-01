import type { SurvivorId } from '@dead-air/shared';

export interface RadioProfile {
  highpass: number;
  lowpass: number;
  saturation: number;
  staticLevel: number;
  outputGain: number;
}

const PROFILES: Record<SurvivorId, RadioProfile> = {
  ward: { highpass: 220, lowpass: 3600, saturation: 0.08, staticLevel: 0.006, outputGain: 0.9 },
  mercer: { highpass: 170, lowpass: 3200, saturation: 0.16, staticLevel: 0.012, outputGain: 0.92 },
  park: { highpass: 240, lowpass: 3900, saturation: 0.06, staticLevel: 0.008, outputGain: 0.88 },
  sokolov: { highpass: 150, lowpass: 3000, saturation: 0.2, staticLevel: 0.014, outputGain: 0.9 },
  vale: { highpass: 190, lowpass: 3400, saturation: 0.03, staticLevel: 0.003, outputGain: 0.86 },
};

export function getRadioProfile(survivorId: SurvivorId): RadioProfile {
  return PROFILES[survivorId];
}
