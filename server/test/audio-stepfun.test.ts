import { describe, expect, it, vi } from 'vitest';
import { StepFunAsrProvider, StepFunGenProvider, StepFunTtsProvider } from '../src/audio/stepfun.js';
import { AudioProviderError } from '../src/audio/types.js';

function sseResponse(events: unknown[]): Response {
  const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n';
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

describe('StepFunTtsProvider', () => {
  it('posts the official speech contract and returns audio bytes', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const provider = new StepFunTtsProvider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/step_plan/v1',
      fetchImpl,
    });

    const result = await provider.synthesize({
      text: 'Control, this is Mercer.',
      voice: 'Ethan',
      instruction: 'Tired, practical, restrained fear.',
      responseFormat: 'mp3',
      sampleRate: 24000,
    });

    expect([...result.audio]).toEqual([1, 2, 3]);
    expect(result.contentType).toBe('audio/mpeg');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.stepfun.com/step_plan/v1/audio/speech');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'stepaudio-3-tts',
      input: 'Control, this is Mercer.',
      voice: 'Ethan',
      instruction: 'Tired, practical, restrained fear.',
      response_format: 'mp3',
      sample_rate: 24000,
    });
  });

  it('rejects empty and non-audio successful responses', async () => {
    for (const response of [
      new Response(new Uint8Array(), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
      new Response('{"error":"failed"}', { status: 200, headers: { 'content-type': 'application/json' } }),
    ]) {
      const provider = new StepFunTtsProvider({ apiKey: 'test-key', fetchImpl: async () => response });
      await expect(provider.synthesize({ text: 'Hello.', voice: 'Ethan' })).rejects.toMatchObject({ code: 'invalid_response' });
    }
  });

  it('streams Base64 SSE audio chunks in order', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => sseResponse([
      { type: 'speech.audio.delta', audio: Buffer.from('one').toString('base64') },
      { type: 'speech.audio.delta', audio: Buffer.from('two').toString('base64') },
      { type: 'speech.audio.done', audio: '' },
    ]));
    const provider = new StepFunTtsProvider({ apiKey: 'test-key', fetchImpl });
    const chunks: Buffer[] = [];
    for await (const chunk of provider.stream({ text: 'Hello.', voice: 'Ethan' })) chunks.push(chunk);

    expect(Buffer.concat(chunks).toString()).toBe('onetwo');
    const body = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(body.stream_format).toBe('sse');
  });

  it('rejects a TTS stream that ends without a terminal event', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => sseResponse([
      { type: 'speech.audio.delta', audio: Buffer.from('partial').toString('base64') },
    ]));
    const provider = new StepFunTtsProvider({ apiKey: 'test-key', fetchImpl });
    const chunks: Buffer[] = [];

    await expect(async () => {
      for await (const chunk of provider.stream({ text: 'Hello.', voice: 'Ethan' })) chunks.push(chunk);
    }).rejects.toBeInstanceOf(AudioProviderError);
  });

  it('parses CRLF SSE framing', async () => {
    const body = [
      `data: ${JSON.stringify({ type: 'speech.audio.delta', audio: Buffer.from('crlf').toString('base64') })}`,
      '',
      `data: ${JSON.stringify({ type: 'speech.audio.done', audio: '' })}`,
      '',
      'data: [DONE]',
      '',
    ].join('\r\n');
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(body, { status: 200 }));
    const provider = new StepFunTtsProvider({ apiKey: 'test-key', fetchImpl });
    const chunks: Buffer[] = [];
    for await (const chunk of provider.stream({ text: 'Hello.', voice: 'Ethan' })) chunks.push(chunk);

    expect(Buffer.concat(chunks).toString()).toBe('crlf');
  });

  it('rejects a terminal SSE event without its terminating blank line', async () => {
    const body = `data: ${JSON.stringify({ type: 'speech.audio.done', audio: '' })}\n`;
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(body, { status: 200 }));
    const provider = new StepFunTtsProvider({ apiKey: 'test-key', fetchImpl });

    await expect(async () => {
      for await (const _chunk of provider.stream({ text: 'Hello.', voice: 'Ethan' })) {
        // no audio expected
      }
    }).rejects.toBeInstanceOf(AudioProviderError);
  });

  it('keeps the timeout active while consuming the audio body', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (_url, init) => ({
      ok: true,
      headers: new Headers({ 'content-type': 'audio/mpeg' }),
      arrayBuffer: () => new Promise<ArrayBuffer>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
    } as Response));
    const provider = new StepFunTtsProvider({ apiKey: 'test-key', fetchImpl, timeoutMs: 10 });

    await expect(provider.synthesize({ text: 'Hello.', voice: 'Ethan' })).rejects.toMatchObject({ code: 'timeout' });
  });
});

describe('StepFunAsrProvider', () => {
  it('posts Base64 WAV to the ASR Max SSE endpoint and returns final text', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => sseResponse([
      { type: 'transcript.text.delta', delta: 'Go to the ' },
      { type: 'transcript.text.delta', delta: 'generator.' },
      { type: 'transcript.text.done', text: 'Go to the generator.' },
    ]));
    const provider = new StepFunAsrProvider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/step_plan/v1',
      fetchImpl,
    });

    const transcript = await provider.transcribe({
      audio: Buffer.from('wav-bytes'),
      contentType: 'audio/wav',
      durationMs: 2000,
      language: 'en',
      hotwords: ['Vesper', 'Mercer'],
    });

    expect(transcript).toMatchObject({ transcript: 'Go to the generator.', provider: 'STEPFUN AUDIO' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.stepfun.com/step_plan/v1/audio/asr/sse');
    expect(init?.headers).toMatchObject({ Accept: 'text/event-stream', Authorization: 'Bearer test-key' });
    const body = JSON.parse(String(init?.body));
    expect(body.audio.input.transcription).toMatchObject({
      model: 'stepaudio-3-asr-max',
      language: 'en',
      hotwords: ['Vesper', 'Mercer'],
    });
    expect(body.audio.input.format.type).toBe('wav');
    expect(body.audio.data).toBe(Buffer.from('wav-bytes').toString('base64'));
  });

  it('rejects an ASR stream that ends without transcript.text.done', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => sseResponse([
      { type: 'transcript.text.delta', delta: 'partial' },
    ]));
    const provider = new StepFunAsrProvider({ apiKey: 'test-key', fetchImpl });

    await expect(provider.transcribe({
      audio: Buffer.from('wav'),
      contentType: 'audio/wav',
      durationMs: 1000,
    })).rejects.toBeInstanceOf(AudioProviderError);
  });
});

describe('StepFunGenProvider', () => {
  it('uses text_to_audio and returns generated audio', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(new Uint8Array([4, 5, 6]), { status: 200 }));
    const provider = new StepFunGenProvider({ apiKey: 'test-key', fetchImpl });

    const result = await provider.generate({
      scripts: [{ text: '[Antarctic wind buffeting a metal vent]' }],
      instruction: 'Cold, distant, oppressive but not horror-staged.',
      responseFormat: 'wav',
    });

    expect([...result.audio]).toEqual([4, 5, 6]);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.stepfun.com/v1/audio/generate');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'stepaudio-3-gen',
      task: 'text_to_audio',
      response_format: 'wav',
    });
  });
});
