import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AiResponse, CharacterContext, ProviderInfo, TransmissionInput } from '@dead-air/shared';
import { SessionStore } from '../src/session.js';
import type { AiProvider } from '../src/ai/types.js';

const info: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' };
const input: TransmissionInput = { channelId: '02', transcript: 'Go to the generator.' };
afterEach(() => vi.useRealTimers());

function response(memory = 'Operator gave an instruction.'): AiResponse {
  return {
    dialogue: 'Copy.',
    emotion: 'anxious',
    intent: 'follow',
    action: { type: 'wait', target: null },
    trustDelta: 0,
    stressDelta: 0,
    memory,
  };
}

class DeferredProvider implements AiProvider {
  readonly info = info;
  pending: ((value: AiResponse) => void) | null = null;

  generate(_context: CharacterContext): Promise<AiResponse> {
    return new Promise((resolve) => {
      this.pending = resolve;
    });
  }
}

class SlowProvider implements AiProvider {
  readonly info = info;

  async generate(context: CharacterContext): Promise<AiResponse> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return response(`Memory: ${context.latestPlayerTransmission}`);
  }
}

describe('SessionStore concurrency', () => {
  it('does not resurrect a session restarted during an AI request', async () => {
    const provider = new DeferredProvider();
    const store = new SessionStore(provider);
    const state = store.create();
    const pending = store.transmit(state.sessionId, input);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(provider.pending).not.toBeNull();
    store.restart(state.sessionId);
    provider.pending?.(response());

    await expect(pending).rejects.toThrow(/restarted/i);
    expect(() => store.get(state.sessionId)).toThrow(/not found/i);
  });

  it('serializes concurrent transmissions so neither update is lost', async () => {
    const store = new SessionStore(new SlowProvider());
    const state = store.create();

    const first = store.transmit(state.sessionId, { channelId: '02', transcript: 'First instruction.' });
    const second = store.transmit(state.sessionId, { channelId: '02', transcript: 'Second instruction.' });
    await Promise.all([first, second]);

    const latest = store.get(state.sessionId);
    expect(latest.survivors.mercer.memories).toHaveLength(2);
    expect(latest.log.some((entry) => entry.text === 'First instruction.')).toBe(true);
    expect(latest.log.some((entry) => entry.text === 'Second instruction.')).toBe(true);
  });

  it('returns the original result for a duplicate request id', async () => {
    const provider = new SlowProvider();
    const store = new SessionStore(provider);
    const state = store.create();
    const request = { ...input, requestId: 'request-1' };

    const first = await store.transmit(state.sessionId, request);
    const duplicate = await store.transmit(state.sessionId, request);

    expect(duplicate).toEqual(first);
    expect(store.get(state.sessionId).log.filter((entry) => entry.text === request.transcript)).toHaveLength(1);
  });

  it('rejects a request id reused for a different transmission', async () => {
    const store = new SessionStore(new SlowProvider());
    const state = store.create();
    await store.transmit(state.sessionId, { ...input, requestId: 'request-1' });

    await expect(store.transmit(state.sessionId, {
      channelId: '02',
      transcript: 'Different instruction.',
      requestId: 'request-1',
    })).rejects.toThrow(/request id/i);
  });

  it('cancels an in-flight AI request without applying a transmission', async () => {
    const provider = new DeferredProvider();
    const store = new SessionStore(provider);
    const state = store.create();
    const controller = new AbortController();
    const pending = store.transmit(state.sessionId, input, controller.signal);

    await new Promise((resolve) => setTimeout(resolve, 0));
    controller.abort();
    await expect(pending).rejects.toThrow(/abort/i);
    provider.pending?.(response());
    await new Promise((resolve) => setTimeout(resolve, 0));

    const latest = store.get(state.sessionId);
    expect(latest.log).toHaveLength(3);
    expect(latest.usage.requests).toBe(1);
    expect(latest.usage.failures).toBe(0);
  });

  it('does not apply an AI response that arrives after the rescue deadline', async () => {
    vi.useFakeTimers();
    const provider = new DeferredProvider();
    const store = new SessionStore(provider);
    const state = store.create({ rescueSeconds: 1 });
    const pending = store.transmit(state.sessionId, input);

    await vi.advanceTimersByTimeAsync(0);
    expect(provider.pending).not.toBeNull();
    await vi.advanceTimersByTimeAsync(2000);
    provider.pending?.(response());

    await expect(pending).rejects.toThrow(/complete/i);
    const latest = store.get(state.sessionId);
    expect(latest.ending).toBe('dead-air');
    expect(latest.log).toHaveLength(3);
    expect(latest.replay).toHaveLength(0);
  });
});
