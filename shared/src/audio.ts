import type { SurvivorId } from './schemas.js';

export interface AudioLatencySummary {
  count: number;
  p50Ms: number;
  p95Ms: number;
  lastMs: number;
}

export interface AudioDiagnostics {
  mode: 'stepaudio' | 'mock';
  providerLabel: string;
  configured: boolean;
  models: { tts: string; asr: string; gen: string };
  voices: Record<SurvivorId, string>;
  limits: { timeoutMs: number; allowGeneration: boolean };
  spend: { spentCny: number; reservedCny: number; maxRequestCny: number; maxTotalCny: number };
  latency: Record<'asr' | 'tts' | 'gen', AudioLatencySummary>;
  cache: { entries: number; maxEntries: number };
  capabilities: { asr: boolean; tts: boolean; ttsStream: boolean; gen: boolean };
}

export interface AsrAudioResponse {
  transcript: string;
  provider: string;
  model: string;
  latencyMs: number;
}
