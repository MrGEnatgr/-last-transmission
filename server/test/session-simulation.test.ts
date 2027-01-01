import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AiResponse, CharacterContext, ProviderInfo } from '@dead-air/shared';
import { SessionStore } from '../src/session.js';
import type { AiProvider } from '../src/ai/types.js';

const info: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };

class FakeProvider implements AiProvider {
  readonly info = info;
  async generate(_context: CharacterContext, options?: Parameters<AiProvider['generate']>[1]): Promise<AiResponse> {
    options?.onUsage?.({
      inputTokens: 120,
      outputTokens: 40,
      estimatedCostCny: 0.002,
      latencyMs: 25,
      attempts: 1,
      costConfigured: true,
    });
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
}

afterEach(() => vi.useRealTimers());

describe('SessionStore simulation clock', () => {
  it('applies configurable simulation speed', () => {
    vi.useFakeTimers();
    const store = new SessionStore(new FakeProvider());
    const state = store.create({ simulationSpeed: 2 });
    vi.advanceTimersByTime(10_000);

    expect(store.get(state.sessionId).elapsedSeconds).toBe(10);
  });

  it('caps real-time jumps after interruptions', () => {
    vi.useFakeTimers();
    const store = new SessionStore(new FakeProvider());
    const state = store.create({ simulationSpeed: 3 });
    vi.advanceTimersByTime(3_600_000);

    expect(store.get(state.sessionId).elapsedSeconds).toBe(15);
  });

  it('records per-session AI usage without exposing it to other sessions', async () => {
    const store = new SessionStore(new FakeProvider());
    const first = store.create();
    const second = store.create();

    await store.transmit(first.sessionId, { channelId: '02', transcript: 'Status.' });

    expect(store.get(first.sessionId).usage).toMatchObject({
      requests: 1,
      inputTokens: 120,
      outputTokens: 40,
      estimatedCostCny: 0.002,
      totalLatencyMs: 25,
    });
    expect(store.get(second.sessionId).usage.requests).toBe(0);
  });

  it('enforces a configurable per-session request limit', async () => {
    const store = new SessionStore(new FakeProvider(), { maxRequestsPerSession: 1 });
    const state = store.create();
    await store.transmit(state.sessionId, { channelId: '02', transcript: 'First.' });

    await expect(store.transmit(state.sessionId, { channelId: '02', transcript: 'Second.' })).rejects.toThrow(/request limit/i);
  });

  it('enforces per-session audio quotas and concurrency caps', () => {
    const store = new SessionStore(new FakeProvider(), {
      maxAudioRequestsPerSession: 2,
      maxConcurrentAudioRequestsPerSession: 1,
    });
    const state = store.create();
    const release = store.beginAudioRequest(state.sessionId);

    expect(() => store.beginAudioRequest(state.sessionId)).toThrow(/concurrent/i);
    release();
    const releaseSecond = store.beginAudioRequest(state.sessionId);
    releaseSecond();
    expect(() => store.beginAudioRequest(state.sessionId)).toThrow(/audio request limit/i);
  });

  it('rejects relay events for legacy and completed sessions', () => {
    vi.useFakeTimers();
    const store = new SessionStore(new FakeProvider());
    const legacy = store.create();
    expect(() => store.applyRelayEvent(legacy.sessionId, { type: 'power_restored' })).toThrow(/Relay 04 encounter/);

    const relay = store.create({ relayEncounter: true, rescueSeconds: 30, simulationSpeed: 20 });
    vi.advanceTimersByTime(60_000);
    expect(store.get(relay.sessionId).ending).not.toBeNull();
    expect(() => store.applyRelayEvent(relay.sessionId, { type: 'power_restored' })).toThrow(/already complete/);
  });
});
