import { describe, expect, it } from 'vitest';
import { AudioService } from '../src/audio/service.js';
import type { AudioConfig } from '../src/audio/config.js';
import type { AsrProvider, GenProvider, TtsProvider, TtsRequest } from '../src/audio/types.js';

const config: AudioConfig = {
  mode: 'stepaudio',
  apiKey: 'test-key',
  baseUrl: 'https://api.stepfun.com/v1',
  models: { tts: 'stepaudio-3-tts', asr: 'stepaudio-3-asr-max', gen: 'stepaudio-3-gen' },
  voices: {
    ward: 'Emily',
    mercer: 'Ethan',
    park: 'Elowen',
    sokolov: 'Edward',
    vale: 'Julian',
  },
  timeoutMs: 1000,
  maxRequestCny: 1,
  maxTotalCny: 1,
  maxCacheEntries: 4,
  allowGeneration: false,
};

class FakeTtsProvider implements TtsProvider {
  calls = 0;
  requests: TtsRequest[] = [];

  async synthesize(request: TtsRequest) {
    this.calls += 1;
    this.requests.push(request);
    return { audio: Buffer.from('audio'), contentType: 'audio/mpeg', provider: 'FAKE', model: 'fake-tts' };
  }

  async *stream() {
    yield Buffer.from('audio');
  }
}

class FakeAsrProvider implements AsrProvider {
  async transcribe() {
    return { transcript: 'Go to the generator.', provider: 'FAKE', model: 'fake-asr' };
  }
}

class FakeGenProvider implements GenProvider {
  async generate() {
    return { audio: Buffer.from('wind'), contentType: 'audio/wav', provider: 'FAKE', model: 'fake-gen' };
  }
}

class HangingTtsProvider implements TtsProvider {
  async synthesize() {
    return { audio: Buffer.from('audio'), contentType: 'audio/mpeg', provider: 'FAKE', model: 'fake-tts' };
  }

  async *stream() {
    yield Buffer.from('first');
    await new Promise(() => undefined);
  }
}

describe('AudioService', () => {
  it('caches only explicitly cacheable fixed dialogue', async () => {
    const tts = new FakeTtsProvider();
    const service = new AudioService({ config, tts, asr: new FakeAsrProvider(), gen: new FakeGenProvider() });

    await service.synthesize('opening', 'mercer', { cacheKey: 'opening-mercer' });
    await service.synthesize('opening', 'mercer', { cacheKey: 'opening-mercer' });
    expect(tts.calls).toBe(1);

    await service.synthesize('dynamic reply', 'mercer');
    await service.synthesize('dynamic reply', 'mercer');
    expect(tts.calls).toBe(3);
  });

  it('does not reuse cached audio across different speed or volume settings', async () => {
    const tts = new FakeTtsProvider();
    const service = new AudioService({ config, tts, asr: new FakeAsrProvider(), gen: new FakeGenProvider() });

    await service.synthesize('opening', 'mercer', { cacheKey: 'opening', speed: 1, volume: 1 });
    await service.synthesize('opening', 'mercer', { cacheKey: 'opening', speed: 1.2, volume: 1 });
    await service.synthesize('opening', 'mercer', { cacheKey: 'opening', speed: 1.2, volume: 0.8 });
    expect(tts.calls).toBe(3);
  });

  it('returns honest diagnostics with voices, limits, and latency', async () => {
    const service = new AudioService({
      config,
      tts: new FakeTtsProvider(),
      asr: new FakeAsrProvider(),
      gen: new FakeGenProvider(),
    });
    await service.synthesize('hello', 'mercer');
    const diagnostics = service.diagnostics();

    expect(diagnostics.mode).toBe('stepaudio');
    expect(diagnostics.voices.mercer).toBe('Ethan');
    expect(diagnostics.latency.tts.count).toBe(1);
    expect(diagnostics.spend.spentCny).toBeGreaterThan(0);
    expect(JSON.stringify(diagnostics)).not.toContain('test-key');
  });

  it('rejects over-budget requests before calling the provider', async () => {
    const tts = new FakeTtsProvider();
    const service = new AudioService({
      config: { ...config, maxRequestCny: 0 },
      tts,
      asr: new FakeAsrProvider(),
      gen: new FakeGenProvider(),
    });

    await expect(service.synthesize('hello', 'mercer')).rejects.toThrow(/spending limit/i);
    expect(tts.calls).toBe(0);
  });

  it('uses the configured voice for each survivor', async () => {
    const tts = new FakeTtsProvider();
    const service = new AudioService({ config, tts, asr: new FakeAsrProvider(), gen: new FakeGenProvider() });

    await service.synthesize('one', 'ward');
    await service.synthesize('two', 'vale');
    expect(tts.requests[0].voice).toBe('Emily');
    expect(tts.requests[1].voice).toBe('Julian');
  });

  it('settles streaming spend when a consumer exits after audio starts', async () => {
    const service = new AudioService({
      config,
      tts: new HangingTtsProvider(),
      asr: new FakeAsrProvider(),
      gen: new FakeGenProvider(),
    });
    const iterator = service.stream('hello', 'mercer')[Symbol.asyncIterator]();
    await iterator.next();
    await iterator.return?.();

    const spend = service.diagnostics().spend;
    expect(spend.reservedCny).toBe(0);
    expect(spend.spentCny).toBeGreaterThan(0);
  });
});
