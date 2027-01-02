import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { MockProvider } from '../src/ai/mock.js';

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createApp({ provider: new MockProvider() });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function post(path: string, body?: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('DEAD AIR API', () => {
  it('reports mock mode honestly', async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.provider.mode).toBe('mock');
    expect(payload.provider.label).toContain('NOT STEP 5');
  });

  it('never serializes private character knowledge to the browser', async () => {
    const response = await post('/api/session');
    const raw = await response.text();

    expect(response.status).toBe(201);
    expect(raw).not.toContain('privateFacts');
    expect(raw).not.toContain('bypassed a safety relay');
    expect(raw).not.toContain('laboratory breach occurred');
  });

  it('creates and restarts an accelerated demo session without hiding mock mode', async () => {
    const created = await post('/api/session', { demoMode: true });
    const { state } = await created.json();

    expect(created.status).toBe(201);
    expect(state.demoMode).toBe(true);
    expect(state.simulationSpeed).toBeGreaterThan(1);
    expect(state.rescueSecondsRemaining).toBeLessThan(720);
    expect(state.seed).toBe(1998);
    expect(state.provider.mode).toBe('mock');

    const restarted = await post(`/api/session/${state.sessionId}/restart`);
    const payload = await restarted.json();
    expect(payload.state.demoMode).toBe(true);
    expect(payload.state.simulationSpeed).toBeGreaterThan(1);
  });

  it('rejects invalid session options', async () => {
    const response = await post('/api/session', { simulationSpeed: 0 });
    expect(response.status).toBe(400);
  });

  it('rejects empty transcripts without creating a transmission', async () => {
    const created = await post('/api/session');
    const { state } = await created.json();
    const before = state.log.length;

    const response = await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '02',
      transcript: '   ',
    });

    expect(response.status).toBe(400);
    const after = await fetch(`${baseUrl}/api/session/${state.sessionId}`).then((result) => result.json());
    expect(after.state.log).toHaveLength(before);
  });

  it('transmits, validates movement, and exposes the updated map state', async () => {
    const created = await post('/api/session');
    const { state } = await created.json();

    const response = await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '02',
      transcript: 'Go to the generator.',
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.actionResult.accepted).toBe(true);
    expect(payload.state.survivors.mercer.movement.to).toBe('generator');
    expect(payload.state.flags.fifthSignal).toBe(true);
    expect(payload.state.log.some((entry: { text: string }) => entry.text === 'Go to the generator.')).toBe(true);
  });

  it('rejects legacy channel five transmissions and directs callers to the entity endpoint', async () => {
    const created = await post('/api/session');
    const { state } = await created.json();

    const early = await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '05',
      transcript: 'Who is this?',
    });
    expect(early.status).toBe(409);
    expect((await early.json()).error.message).toContain('entity transmission endpoint');

    await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '02',
      transcript: 'I am here. Go to the generator.',
    });
    const answered = await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '05',
      transcript: 'Who is this?',
    });
    expect(answered.status).toBe(409);
    expect((await answered.json()).error.message).toContain('entity transmission endpoint');
  });

  it('keeps relay-encounter channel five locked until the local breaker event', async () => {
    const created = await post('/api/session', { relayEncounter: true });
    const { state } = await created.json();
    expect(state.relayEncounter).toBe(true);

    await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '02',
      transcript: "I'll stay on the radio.",
    });
    const before = await fetch(`${baseUrl}/api/session/${state.sessionId}`).then((result) => result.json());
    expect(before.state.flags.fifthSignal).toBe(false);

    const restored = await post(`/api/session/${state.sessionId}/relay-event`, { type: 'power_restored' });
    const payload = await restored.json();
    expect(restored.status).toBe(200);
    expect(payload.state.flags.fifthSignal).toBe(true);
    expect(payload.state.log.some((entry: { text: string }) => entry.text.includes('CARRIER 05 DETECTED'))).toBe(true);
  });

  it('restarts into a clean session', async () => {
    const created = await post('/api/session');
    const { state } = await created.json();
    await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '02',
      transcript: 'Go to the generator.',
    });

    const restarted = await post(`/api/session/${state.sessionId}/restart`);
    const payload = await restarted.json();

    expect(restarted.status).toBe(200);
    expect(payload.state.sessionId).not.toBe(state.sessionId);
    expect(payload.state.survivors.mercer).not.toHaveProperty('memories');
    expect(payload.state.log).toHaveLength(3);
    expect(payload.state.flags.fifthSignal).toBe(false);
  });
});
