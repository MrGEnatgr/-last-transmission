import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { MockProvider } from '../src/ai/mock.js';
import { AudioService } from '../src/audio/service.js';
import { MockAsrProvider, MockGenProvider, MockTtsProvider } from '../src/audio/mock.js';

function silentWav(): Buffer {
  const dataSize = 32000;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(16000, 24);
  buffer.writeUInt32LE(32000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const audio = new AudioService({
    config: {
      mode: 'mock',
      baseUrl: 'https://api.stepfun.com/v1',
      models: { tts: 'mock-tts', asr: 'mock-asr', gen: 'mock-gen' },
      voices: { ward: 'Emily', mercer: 'Ethan', park: 'Elowen', sokolov: 'Edward', vale: 'Julian' },
      timeoutMs: 1000,
      maxRequestCny: 1,
      maxTotalCny: 1,
      maxCacheEntries: 4,
      allowGeneration: false,
    },
    tts: new MockTtsProvider(),
    asr: new MockAsrProvider(),
    gen: new MockGenProvider(),
  });
  server = createApp({ provider: new MockProvider(), audioService: audio });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe('audio API', () => {
  it('reports mock audio diagnostics without secrets', async () => {
    const response = await fetch(`${baseUrl}/api/audio/diagnostics`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe('mock');
    expect(payload.providerLabel).toContain('NOT STEPAUDIO');
    expect(payload.voices.mercer).toBe('Ethan');
  });

  it('returns labeled mock audio for a valid TTS request', async () => {
    const created = await fetch(`${baseUrl}/api/session`, { method: 'POST' });
    const { state } = await created.json();
    const response = await fetch(`${baseUrl}/api/audio/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Control, this is Mercer.', survivorId: 'mercer', sessionId: state.sessionId }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('audio/wav');
    expect(response.headers.get('x-audio-provider')).toContain('MOCK');
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(44);
  });

  it('rejects invalid TTS input and unavailable mock ASR', async () => {
    const invalid = await fetch(`${baseUrl}/api/audio/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: '', survivorId: 'mercer' }),
    });
    expect(invalid.status).toBe(400);

    const created = await fetch(`${baseUrl}/api/session`, { method: 'POST' });
    const { state } = await created.json();
    const form = new FormData();
    form.set('audio', new Blob([new Uint8Array(silentWav())], { type: 'audio/wav' }), 'clip.wav');
    form.set('sessionId', state.sessionId);
    const asr = await fetch(`${baseUrl}/api/audio/asr`, { method: 'POST', headers: { 'x-audio-duration-ms': '1000' }, body: form });
    expect(asr.status).toBe(503);
  });

  it('requires session attribution for gameplay audio', async () => {
    const tts = await fetch(`${baseUrl}/api/audio/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Control, this is Mercer.', survivorId: 'mercer' }),
    });
    expect(tts.status).toBe(400);

    const form = new FormData();
    form.set('audio', new Blob([new Uint8Array(silentWav())], { type: 'audio/wav' }), 'clip.wav');
    const asr = await fetch(`${baseUrl}/api/audio/asr`, { method: 'POST', body: form });
    expect(asr.status).toBe(400);
  });

  it('attributes audio usage and fallback reports to one session', async () => {
    const created = await fetch(`${baseUrl}/api/session`, { method: 'POST' });
    const { state } = await created.json();
    const tts = await fetch(`${baseUrl}/api/audio/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Control, this is Mercer.', survivorId: 'mercer', sessionId: state.sessionId }),
    });
    expect(tts.status).toBe(200);

    const fallback = await fetch(`${baseUrl}/api/session/${state.sessionId}/fallback`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ operation: 'tts' }),
    });
    expect(fallback.status).toBe(200);

    const updated = await fetch(`${baseUrl}/api/session/${state.sessionId}`).then((response) => response.json());
    expect(updated.state.usage.audioRequests).toBe(1);
    expect(updated.state.usage.audioFallbacks).toBe(1);
    expect(updated.state.usage.audioTtsFallbacks).toBe(1);
  });
});
