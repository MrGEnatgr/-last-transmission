import type { SurvivorId } from '@dead-air/shared';
import { FixedAudioCache } from './cache.js';
import type { AudioConfig } from './config.js';
import { LatencyTracker } from './latency.js';
import { estimateAsrCostCny, estimateGenCostCny, estimateTtsCostCny, SpendGuard } from './spend.js';
import type { AsrProvider, AsrRequest, AudioResult, GenProvider, GenRequest, TtsProvider } from './types.js';

export interface SynthesizeOptions {
  instruction?: string;
  cacheKey?: string;
  responseFormat?: 'mp3' | 'wav' | 'flac' | 'opus' | 'pcm';
  sampleRate?: number;
  speed?: number;
  volume?: number;
}

export interface AudioDiagnostics {
  mode: 'stepaudio' | 'mock';
  providerLabel: string;
  configured: boolean;
  models: AudioConfig['models'];
  voices: AudioConfig['voices'];
  limits: { timeoutMs: number; allowGeneration: boolean };
  spend: ReturnType<SpendGuard['snapshot']>;
  latency: ReturnType<LatencyTracker['snapshot']>;
  cache: ReturnType<FixedAudioCache['snapshot']>;
  capabilities: { asr: boolean; tts: boolean; ttsStream: boolean; gen: boolean };
}

export interface AudioServiceOptions {
  config: AudioConfig;
  tts: TtsProvider;
  asr: AsrProvider;
  gen: GenProvider;
  spendGuard?: SpendGuard;
  cache?: FixedAudioCache;
  latency?: LatencyTracker;
}

export class AudioService {
  private readonly config: AudioConfig;
  private readonly tts: TtsProvider;
  private readonly asr: AsrProvider;
  private readonly gen: GenProvider;
  private readonly spendGuard: SpendGuard;
  private readonly cache: FixedAudioCache;
  private readonly latency: LatencyTracker;

  constructor(options: AudioServiceOptions) {
    this.config = options.config;
    this.tts = options.tts;
    this.asr = options.asr;
    this.gen = options.gen;
    this.spendGuard = options.spendGuard ?? new SpendGuard(options.config.maxRequestCny, options.config.maxTotalCny);
    this.cache = options.cache ?? new FixedAudioCache(options.config.maxCacheEntries);
    this.latency = options.latency ?? new LatencyTracker();
  }

  diagnostics(): AudioDiagnostics {
    return {
      mode: this.config.mode,
      providerLabel: this.config.mode === 'stepaudio' ? 'STEPFUN AUDIO' : 'MOCK AUDIO — NOT STEPAUDIO',
      configured: Boolean(this.config.apiKey),
      models: { ...this.config.models },
      voices: { ...this.config.voices },
      limits: { timeoutMs: this.config.timeoutMs, allowGeneration: this.config.allowGeneration },
      spend: this.spendGuard.snapshot(),
      latency: this.latency.snapshot(),
      cache: this.cache.snapshot(),
      capabilities: {
        asr: this.config.mode === 'stepaudio',
        tts: true,
        ttsStream: true,
        gen: this.config.mode === 'stepaudio' && this.config.allowGeneration,
      },
    };
  }

  async transcribe(request: AsrRequest, signal?: AbortSignal): Promise<{ transcript: string; provider: string; model: string; latencyMs: number }> {
    const startedAt = performance.now();
    const reservation = this.config.mode === 'stepaudio'
      ? this.spendGuard.reserve(estimateAsrCostCny(request.durationMs))
      : null;
    try {
      const result = await this.asr.transcribe(request, signal);
      reservation?.commit();
      const latencyMs = Math.round(performance.now() - startedAt);
      this.latency.record('asr', latencyMs);
      return { ...result, latencyMs };
    } catch (error) {
      reservation?.release();
      throw error;
    }
  }

  async synthesize(
    text: string,
    survivorId: SurvivorId,
    options: SynthesizeOptions = {},
    signal?: AbortSignal,
  ): Promise<AudioResult & { latencyMs: number; cached: boolean }> {
    const cacheKey = options.cacheKey
      ? JSON.stringify([
          options.cacheKey,
          text,
          survivorId,
          options.instruction,
          options.responseFormat,
          options.sampleRate,
          options.speed,
          options.volume,
        ])
      : null;
    if (cacheKey) {
      const cached = this.cache.get(cacheKey);
      if (cached) return { ...cached, latencyMs: 0, cached: true };
    }

    const startedAt = performance.now();
    const reservation = this.config.mode === 'stepaudio'
      ? this.spendGuard.reserve(estimateTtsCostCny(text))
      : null;
    try {
      const result = await this.tts.synthesize({
        text,
        voice: this.config.voices[survivorId],
        instruction: options.instruction,
        responseFormat: options.responseFormat,
        sampleRate: options.sampleRate,
        speed: options.speed,
        volume: options.volume,
      }, signal);
      reservation?.commit();
      const latencyMs = Math.round(performance.now() - startedAt);
      this.latency.record('tts', latencyMs);
      if (cacheKey) this.cache.set(cacheKey, result);
      return { ...result, latencyMs, cached: false };
    } catch (error) {
      reservation?.release();
      throw error;
    }
  }

  async *stream(text: string, survivorId: SurvivorId, options: SynthesizeOptions = {}, signal?: AbortSignal): AsyncIterable<Buffer> {
    const startedAt = performance.now();
    const reservation = this.config.mode === 'stepaudio'
      ? this.spendGuard.reserve(estimateTtsCostCny(text))
      : null;
    let dispatched = false;
    let settled = false;
    const settle = (commit: boolean) => {
      if (settled) return;
      settled = true;
      if (commit) reservation?.commit();
      else reservation?.release();
    };
    try {
      for await (const chunk of this.tts.stream({
        text,
        voice: this.config.voices[survivorId],
        instruction: options.instruction,
        responseFormat: options.responseFormat,
        sampleRate: options.sampleRate,
        speed: options.speed,
        volume: options.volume,
      }, signal)) {
        dispatched = true;
        yield chunk;
      }
      settle(true);
      this.latency.record('tts', Math.round(performance.now() - startedAt));
    } catch (error) {
      settle(dispatched);
      throw error;
    } finally {
      settle(dispatched);
    }
  }

  async generate(request: GenRequest, signal?: AbortSignal): Promise<AudioResult & { latencyMs: number }> {
    if (!this.config.allowGeneration) throw new Error('Audio generation is disabled.');
    const startedAt = performance.now();
    const billingText = [request.instruction ?? '', ...request.scripts.map((script) => script.text)].join(' ');
    const reservation = this.config.mode === 'stepaudio'
      ? this.spendGuard.reserve(estimateGenCostCny(billingText))
      : null;
    try {
      const result = await this.gen.generate(request, signal);
      reservation?.commit();
      const latencyMs = Math.round(performance.now() - startedAt);
      this.latency.record('gen', latencyMs);
      return { ...result, latencyMs };
    } catch (error) {
      reservation?.release();
      throw error;
    }
  }
}
