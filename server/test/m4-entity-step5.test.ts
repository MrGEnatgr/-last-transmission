import { describe, expect, it, vi } from 'vitest';
import { createInitialState } from '@dead-air/shared';
import type { ProviderInfo } from '@dead-air/shared';
import { buildEntityContext } from '../src/ai/entity.js';
import { AiProviderError, Step5Provider } from '../src/ai/step5.js';

const providerInfo: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };

function context() {
  const state = createInitialState('11111111-1111-4111-8111-111111111111', providerInfo);
  state.flags.fifthSignal = true;
  state.survivors.vale.radioConnected = true;
  return buildEntityContext(state, 'Who is this?');
}

function completion(content: string): Response {
  return new Response(JSON.stringify({
    choices: [{ finish_reason: 'stop', message: { content } }],
    usage: { prompt_tokens: 80, completion_tokens: 20 },
  }), { status: 200, headers: { 'content-type': 'application/json' } });
}

describe('Step5Provider Channel 05 entity generation', () => {
  it('uses the existing Step 5 transport with a strict text-only entity schema', async () => {
    const fetchImpl = vi.fn(async () => completion(JSON.stringify({
      dialogue: 'Good. You are finally here.',
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'contact',
    })));
    const provider = new Step5Provider({ apiKey: 'test-key', fetchImpl, retryDelayMs: 0 });

    await expect(provider.generateEntity(context())).resolves.toMatchObject({ stage: 'contact' });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.stepfun.com/v1/chat/completions');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe('step-5');
    expect(body.response_format).toMatchObject({
      type: 'json_schema',
      json_schema: { name: 'dead_air_entity_response', strict: true },
    });
    expect(Object.keys(body.response_format.json_schema.schema.properties)).toEqual([
      'dialogue',
      'emotion',
      'intent',
      'stage',
    ]);
    expect(JSON.stringify(body.messages)).toContain('no voice cloning');
  });

  it('rejects malformed JSON and fields that could mutate state', async () => {
    const malformedJson = vi.fn(async () => completion('not json'));
    await expect(new Step5Provider({
      apiKey: 'test-key',
      fetchImpl: malformedJson,
      retryDelayMs: 0,
    }).generateEntity(context())).rejects.toBeInstanceOf(AiProviderError);

    const malicious = vi.fn(async () => completion(JSON.stringify({
      dialogue: 'I restored the generator.',
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'contact',
      action: { type: 'restore_power', target: 'generator' },
      generatorOnline: true,
    })));
    await expect(new Step5Provider({
      apiKey: 'test-key',
      fetchImpl: malicious,
      retryDelayMs: 0,
    }).generateEntity(context())).rejects.toBeInstanceOf(AiProviderError);
  });

  it('rejects a valid shape with the wrong server-derived stage', async () => {
    const fetchImpl = vi.fn(async () => completion(JSON.stringify({
      dialogue: 'The station is already lost.',
      emotion: 'unnerved',
      intent: 'warn',
      stage: 'warning',
    })));
    await expect(new Step5Provider({
      apiKey: 'test-key',
      fetchImpl,
      retryDelayMs: 0,
    }).generateEntity(context())).rejects.toBeInstanceOf(AiProviderError);
  });
});
