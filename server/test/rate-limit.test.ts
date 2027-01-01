import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { MockProvider } from '../src/ai/mock.js';

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createApp({ provider: new MockProvider(), rateLimitPerMinute: 1 });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe('rate limiting', () => {
  it('does not count health or telemetry reads as transmissions', async () => {
    expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200);

    const created = await fetch(`${baseUrl}/api/session`, { method: 'POST' });
    const { state } = await created.json();
    expect((await fetch(`${baseUrl}/api/session/${state.sessionId}`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/session/${state.sessionId}`)).status).toBe(200);

    const first = await fetch(`${baseUrl}/api/session/${state.sessionId}/transmit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ channelId: '02', transcript: 'Go to the generator.' }),
    });
    expect(first.status).toBe(200);

    const second = await fetch(`${baseUrl}/api/session/${state.sessionId}/transmit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ channelId: '02', transcript: 'What do you remember?' }),
    });
    expect(second.status).toBe(429);
  });

  it('rate-limits expensive audio routes separately from session creation', async () => {
    const created = await fetch(`${baseUrl}/api/session`, { method: 'POST' });
    const { state } = await created.json();
    const body = JSON.stringify({ text: 'Control, this is Mercer.', survivorId: 'mercer', sessionId: state.sessionId });

    const first = await fetch(`${baseUrl}/api/audio/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    expect(first.status).toBe(200);

    const second = await fetch(`${baseUrl}/api/audio/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    expect(second.status).toBe(429);
  });
});
