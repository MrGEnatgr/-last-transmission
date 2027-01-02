export const AUDIO_BUSES = [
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
] as const;

export type AudioBus = typeof AUDIO_BUSES[number];

export const DEFAULT_BUS_VOLUMES: Record<AudioBus, number> = {
  master: 0.9,
  environment: 0.35,
  weather: 0.4,
  electrical: 0.85,
  radio: 1,
  survivor: 0.8,
  movement: 0.85,
  interaction: 0.85,
  horror: 0.85,
  accessibility: 0.9,
};

export interface AudioMixer {
  readonly buses: Record<AudioBus, GainNode>;
  readonly master: GainNode;
  setVolume(bus: AudioBus, volume: number): void;
  dispose(): void;
}

export function volumeToGain(volume: number): number {
  if (!Number.isFinite(volume)) return 0;
  const normalized = Math.max(0, Math.min(1, volume));
  return normalized * normalized;
}

export function createAudioMixer(context: BaseAudioContext, destination: AudioNode): AudioMixer {
  const master = context.createGain();
  master.gain.value = volumeToGain(DEFAULT_BUS_VOLUMES.master);

  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  master.connect(limiter).connect(destination);

  const buses = { master } as Record<AudioBus, GainNode>;
  for (const bus of AUDIO_BUSES) {
    if (bus === 'master') continue;
    const gain = context.createGain();
    gain.gain.value = volumeToGain(DEFAULT_BUS_VOLUMES[bus]);
    gain.connect(master);
    buses[bus] = gain;
  }

  return {
    master,
    buses,
    setVolume(bus, volume) {
      buses[bus].gain.setTargetAtTime(volumeToGain(volume), context.currentTime, 0.02);
    },
    dispose() {
      for (const bus of AUDIO_BUSES) buses[bus].disconnect();
      limiter.disconnect();
    },
  };
}
