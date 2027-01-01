import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AudioDiagnostics, AsrAudioResponse, TtsRequest } from '@dead-air/shared';
import { getAudioDiagnostics, reportAudioFallback, synthesizeAudio, transcribeAudio } from './audio.js';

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

afterEach(() => vi.unstubAllGlobals());

describe('audio API client', () => {
  it('fetches provider diagnostics', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(diagnostics))));
    await expect(getAudioDiagnostics()).resolves.toEqual(diagnostics);
  });

  it('posts TTS requests and returns audio bytes with provider metadata', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'x-audio-provider': 'STEPFUN AUDIO', 'x-audio-latency-ms': '123', 'x-audio-cached': '0' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const request: TtsRequest = { text: 'Hello.', survivorId: 'mercer', sessionId: '11111111-1111-4111-8111-111111111111' };

    const result = await synthesizeAudio(request);
    expect([...new Uint8Array(result.audio)]).toEqual([1, 2, 3]);
    expect(result.provider).toBe('STEPFUN AUDIO');
    expect(result.latencyMs).toBe(123);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(request);
  });

  it('uploads WAV audio for ASR and returns the transcript', async () => {
    const payload: AsrAudioResponse = { transcript: 'Go to the generator.', provider: 'STEPFUN AUDIO', model: 'stepaudio-3-asr-max', latencyMs: 200 };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(payload)));
    vi.stubGlobal('fetch', fetchMock);

    await expect(transcribeAudio(
      new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }),
      1000,
      undefined,
      '11111111-1111-4111-8111-111111111111',
    )).resolves.toEqual(payload);
    const init = fetchMock.mock.calls[0][1];
    expect(init?.body).toBeInstanceOf(FormData);
    expect(init?.headers).toMatchObject({ 'x-audio-duration-ms': '1000' });
  });

  it('attributes ASR audio to a session and reports fallback use', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({
      transcript: 'Copy.', provider: 'STEPFUN AUDIO', model: 'stepaudio-3-asr-max', latencyMs: 100,
    })));
    vi.stubGlobal('fetch', fetchMock);
    const sessionId = '11111111-1111-4111-8111-111111111111';

    await transcribeAudio(new Blob(['wav'], { type: 'audio/wav' }), 1000, undefined, sessionId);
    expect((fetchMock.mock.calls[0][1]?.body as FormData).get('sessionId')).toBe(sessionId);

    await reportAudioFallback(sessionId, 'tts');
    expect(fetchMock.mock.calls[1][0]).toBe(`/api/session/${sessionId}/fallback`);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ operation: 'tts' });
  });
});
