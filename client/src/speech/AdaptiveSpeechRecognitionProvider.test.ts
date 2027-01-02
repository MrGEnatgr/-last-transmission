import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AudioDiagnostics } from '@dead-air/shared';
import { AdaptiveSpeechRecognitionProvider } from './AdaptiveSpeechRecognitionProvider.js';
import type { RecognitionCallbacks, SpeechRecognitionProvider } from './types.js';

const diagnostics: AudioDiagnostics = {
  mode: 'mock',
  providerLabel: 'MOCK AUDIO — NOT STEPAUDIO',
  configured: false,
  models: { tts: 'mock-tts', asr: 'mock-asr', gen: 'mock-gen' },
  voices: { ward: 'Emily', mercer: 'Ethan', park: 'Elowen', sokolov: 'Edward', vale: 'Julian' },
  limits: { timeoutMs: 1000, allowGeneration: false },
  spend: { spentCny: 0, reservedCny: 0, maxRequestCny: 1, maxTotalCny: 1 },
  latency: {
    asr: { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 },
    tts: { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 },
    gen: { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 },
  },
  cache: { entries: 0, maxEntries: 4 },
  capabilities: { asr: false, tts: true, ttsStream: true, gen: false },
};

class FakeProvider implements SpeechRecognitionProvider {
  starts = 0;
  stops = 0;
  aborts = 0;
  callbacks: RecognitionCallbacks | null = null;
  isSupported() { return true; }
  start(callbacks: RecognitionCallbacks) { this.starts += 1; this.callbacks = callbacks; }
  stop() { this.stops += 1; }
  abort() { this.aborts += 1; }
}

afterEach(() => vi.unstubAllGlobals());

describe('AdaptiveSpeechRecognitionProvider', () => {
  it('uses browser recognition when audio diagnostics are mock', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(diagnostics))));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    await vi.waitFor(() => expect(browser.starts).toBe(1));
    expect(server.starts).toBe(0);
  });

  it('uses server recognition when StepAudio ASR is available', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      ...diagnostics,
      mode: 'stepaudio',
      capabilities: { ...diagnostics.capabilities, asr: true },
    }))));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    await vi.waitFor(() => expect(server.starts).toBe(1));
    expect(browser.starts).toBe(0);
  });

  it('falls back to browser recognition when diagnostics fail', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    await vi.waitFor(() => expect(browser.starts).toBe(1));
  });

  it('uses server recognition after diagnostics fail when browser recognition is unsupported', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    vi.spyOn(browser, 'isSupported').mockReturnValue(false);
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    await vi.waitFor(() => expect(server.starts).toBe(1));
    expect(browser.starts).toBe(0);
  });

  it('reports unsupported after diagnostics fail when neither recognizer is supported', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    vi.spyOn(server, 'isSupported').mockReturnValue(false);
    vi.spyOn(browser, 'isSupported').mockReturnValue(false);
    const onError = vi.fn();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError, onEnd: vi.fn() });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(server.starts).toBe(0);
    expect(browser.starts).toBe(0);
  });

  it('stops a recognition session that starts after SPACE release', async () => {
    const deferred: { resolve?: (response: Response) => void } = {};
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { deferred.resolve = resolve; })));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    provider.stop();
    deferred.resolve?.(new Response(JSON.stringify(diagnostics)));

    await vi.waitFor(() => expect(browser.starts).toBe(1));
    await vi.waitFor(() => expect(browser.stops).toBe(1));
  });

  it('does not let an old STOP cancel a newer recognition session', async () => {
    const deferred: { resolve?: (response: Response) => void } = {};
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(() => {
      calls += 1;
      if (calls === 1) return new Promise<Response>((resolve) => { deferred.resolve = resolve; });
      return Promise.resolve(new Response(JSON.stringify(diagnostics)));
    }));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    provider.stop();
    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    deferred.resolve?.(new Response(JSON.stringify(diagnostics)));

    await vi.waitFor(() => expect(browser.starts).toBe(1));
    expect(browser.stops).toBe(0);
  });

  it('uses browser recognition after a server ASR failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      ...diagnostics,
      mode: 'stepaudio',
      capabilities: { ...diagnostics.capabilities, asr: true },
    }))));
    const server = new FakeProvider();
    const browser = new FakeProvider();
    const provider = new AdaptiveSpeechRecognitionProvider(server, browser);

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    await vi.waitFor(() => expect(server.starts).toBe(1));
    server.callbacks?.onError('provider unavailable');

    provider.start({ onTranscript: vi.fn(), onError: vi.fn(), onEnd: vi.fn() });
    await vi.waitFor(() => expect(browser.starts).toBe(1));
    expect(server.starts).toBe(1);
  });
});
