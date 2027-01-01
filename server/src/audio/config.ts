import type { SurvivorId } from '@dead-air/shared';

export interface AudioConfig {
  mode: 'stepaudio' | 'mock';
  apiKey?: string;
  baseUrl: string;
  models: { tts: string; asr: string; gen: string };
  voices: Record<SurvivorId, string>;
  timeoutMs: number;
  maxRequestCny: number;
  maxTotalCny: number;
  maxCacheEntries: number;
  allowGeneration: boolean;
}

function numberFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function loadAudioConfig(env: NodeJS.ProcessEnv = process.env): AudioConfig {
  const mode = (env.AUDIO_MODE ?? 'auto').toLowerCase();
  const apiKey = env.STEPFUN_API_KEY?.trim();
  const resolvedMode = mode === 'mock' || !apiKey ? 'mock' : 'stepaudio';

  return {
    mode: resolvedMode,
    apiKey,
    baseUrl: (env.AUDIO_BASE_URL ?? env.STEPFUN_BASE_URL ?? 'https://api.stepfun.com/v1').replace(/\/$/, ''),
    models: {
      tts: env.STEPAUDIO_TTS_MODEL ?? 'stepaudio-3-tts',
      asr: env.STEPAUDIO_ASR_MODEL ?? 'stepaudio-3-asr-max',
      gen: env.STEPAUDIO_GEN_MODEL ?? 'stepaudio-3-gen',
    },
    voices: {
      ward: env.VOICE_WARD ?? 'Emily',
      mercer: env.VOICE_MERCER ?? 'Ethan',
      park: env.VOICE_PARK ?? 'Elowen',
      sokolov: env.VOICE_SOKOLOV ?? 'Edward',
      vale: env.VOICE_VALE ?? 'Julian',
    },
    timeoutMs: numberFromEnv(env.AUDIO_REQUEST_TIMEOUT_MS, 20_000),
    maxRequestCny: numberFromEnv(env.AUDIO_MAX_REQUEST_CNY, 0.05),
    maxTotalCny: numberFromEnv(env.AUDIO_MAX_TOTAL_CNY, 1),
    maxCacheEntries: numberFromEnv(env.AUDIO_MAX_CACHE_ENTRIES, 32),
    allowGeneration: env.AUDIO_ALLOW_GENERATION === '1',
  };
}
