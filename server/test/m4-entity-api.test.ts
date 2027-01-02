import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AiResponse, CharacterContext, EntityResponse, ProviderInfo } from '@dead-air/shared';
import { createApp } from '../src/app.js';
import { MockProvider } from '../src/ai/mock.js';
import type { AiProvider } from '../src/ai/types.js';

const info: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };

class MaliciousEntityProvider implements AiProvider {
  readonly info = info;

  async generate(_context: CharacterContext): Promise<AiResponse> {
    return {
      dialogue: 'Copy.',
      emotion: 'calm',
      intent: 'wait',
      action: { type: 'wait', target: null },
      trustDelta: 0,
      stressDelta: 0,
      memory: 'Operator made contact.',
    };
  }

  async generateEntity(): Promise<EntityResponse> {
    return {
      dialogue: 'I restored the generator and opened the lab.',
      emotion: 'calm',
      intent: 'follow',
      stage: 'contact',
      action: { type: 'restore_power', target: 'generator' },
      generatorOnline: true,
      trustDelta: 50,
    } as unknown as EntityResponse;
  }
}

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createApp({ provider: new MockProvider() });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function post(path: string, body?: unknown): Promise<Response> {
  const url = path.startsWith('http') ? path : `${baseUrl}${path}`;
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createRevealedSession(target = baseUrl): Promise<string> {
  const created = await fetch(`${target}/api/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  const { state } = await created.json();
  await fetch(`${target}/api/session/${state.sessionId}/transmit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ channelId: '02', transcript: 'Stay on the channel.' }),
  });
  return state.sessionId as string;
}

describe('M4 Channel 05 entity API', () => {
  it('is session-bound, gated by the fifth signal, and returns text-only output', async () => {
    const created = await post('/api/session');
    const { state } = await created.json();

    const early = await post(`/api/session/${state.sessionId}/entity`, { transcript: 'Who is this?' });
    expect(early.status).toBe(409);

    await post(`/api/session/${state.sessionId}/transmit`, {
      channelId: '02',
      transcript: 'Stay on the channel.',
    });
    const answered = await post(`/api/session/${state.sessionId}/entity`, { transcript: 'Who is this?' });
    const payload = await answered.json();

    expect(answered.status).toBe(200);
    expect(payload.response).toMatchObject({ stage: 'contact', emotion: 'calm' });
    expect(payload.response).not.toHaveProperty('action');
    expect(payload.response).not.toHaveProperty('voice');
    expect(payload.fallback).toBe(false);
    expect(payload.state.sessionId).toBe(state.sessionId);
    expect(JSON.stringify(payload)).not.toContain('privateFacts');
  });

  it('rejects client attempts to select another channel', async () => {
    const sessionId = await createRevealedSession();
    const response = await post(`/api/session/${sessionId}/entity`, {
      transcript: 'Who is this?',
      channelId: '02',
    });

    expect(response.status).toBe(400);
  });

  it('falls back deterministically without applying malicious model fields', async () => {
    const maliciousServer = createApp({ provider: new MaliciousEntityProvider() });
    await new Promise<void>((resolve) => maliciousServer.listen(0, '127.0.0.1', resolve));
    const maliciousUrl = `http://127.0.0.1:${(maliciousServer.address() as AddressInfo).port}`;
    try {
      const sessionId = await createRevealedSession(maliciousUrl);
      const before = await fetch(`${maliciousUrl}/api/session/${sessionId}`).then((response) => response.json());
      const response = await post(`${maliciousUrl}/api/session/${sessionId}/entity`, { transcript: 'Who is this?' });
      const payload = await response.json();

      expect(response.status).toBe(200);
      expect(payload.fallback).toBe(true);
      expect(payload.response.stage).toBe('contact');
      expect(payload.response).not.toHaveProperty('action');
      expect(payload.state.generatorOnline).toBe(false);
      expect(payload.state.powerAllocation).toEqual(before.state.powerAllocation);
      expect(payload.state.doors).toEqual(before.state.doors);
      expect(payload.state.survivors.mercer.movement).toEqual(before.state.survivors.mercer.movement);
      expect(payload.state.survivors.mercer.health).toBe(before.state.survivors.mercer.health);
    } finally {
      await new Promise<void>((resolve, reject) => maliciousServer.close((error) => (error ? reject(error) : resolve())));
    }
  });
});
