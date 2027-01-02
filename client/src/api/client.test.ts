import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EntityTransmissionResult, PublicGameState, PublicTransmissionResult } from '@dead-air/shared';
import { createSession, getSession, restartSession, transmit, transmitEntity } from './client.js';

const state = {
  sessionId: '11111111-1111-4111-8111-111111111111',
  survivors: {},
  log: [],
} as unknown as PublicGameState;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API client', () => {
  it('creates and restarts sessions through the server API', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ state }), { status: 201 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ state: { ...state, sessionId: '22222222-2222-4222-8222-222222222222' } })),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(createSession({ demoMode: true })).resolves.toEqual(state);
    await expect(restartSession(state.sessionId)).resolves.toMatchObject({
      sessionId: '22222222-2222-4222-8222-222222222222',
    });
    expect(fetchMock.mock.calls[1][0]).toBe(`/api/session/${state.sessionId}/restart`);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ demoMode: true });
  });

  it('posts a validated transcript and returns the full transmission result', async () => {
    const result: PublicTransmissionResult = {
      state,
      response: null,
      actionResult: null,
      provider: { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' },
    };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result)));
    vi.stubGlobal('fetch', fetchMock);

    await expect(transmit(state.sessionId, { channelId: '02', transcript: 'Go to the generator.' })).resolves.toEqual(result);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/session/${state.sessionId}/transmit`);
    expect(JSON.parse(String(init?.body))).toEqual({
      channelId: '02',
      transcript: 'Go to the generator.',
      requestId: expect.any(String),
    });
  });

  it('routes Channel 05 transcripts through the entity endpoint', async () => {
    const result: Omit<EntityTransmissionResult, 'state'> & { state: PublicGameState } = {
      state,
      response: { dialogue: 'You said: "keep this channel open."', emotion: 'guarded', intent: 'echo', stage: 'echo' },
      provider: { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' },
      fallback: false,
    };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result)));
    vi.stubGlobal('fetch', fetchMock);

    await expect(transmitEntity(state.sessionId, { transcript: 'Who is this?', requestId: 'entity-1' })).resolves.toEqual(result);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/session/${state.sessionId}/entity`);
    expect(JSON.parse(String(init?.body))).toEqual({ transcript: 'Who is this?', requestId: 'entity-1' });
  });

  it('surfaces server failures without inventing a response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Session not found.' } }), { status: 404 })),
    );

    await expect(getSession(state.sessionId)).rejects.toThrow('Session not found.');
  });
});
