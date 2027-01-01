import type { SurvivorId } from '@dead-air/shared';

export interface VoiceProfile {
  rate: number;
  pitch: number;
  volume: number;
  voiceHint: string;
}

const PROFILES: Record<SurvivorId, VoiceProfile> = {
  ward: { rate: 0.94, pitch: 0.9, volume: 0.86, voiceHint: 'Google UK English Female' },
  mercer: { rate: 0.97, pitch: 0.76, volume: 0.9, voiceHint: 'Google US English' },
  park: { rate: 1.02, pitch: 1.08, volume: 0.84, voiceHint: 'Google US English' },
  sokolov: { rate: 0.9, pitch: 0.7, volume: 0.88, voiceHint: 'Google UK English Male' },
  vale: { rate: 0.82, pitch: 0.6, volume: 0.82, voiceHint: 'Google UK English Male' },
};

export function getVoiceProfile(survivorId: SurvivorId): VoiceProfile {
  return PROFILES[survivorId];
}
