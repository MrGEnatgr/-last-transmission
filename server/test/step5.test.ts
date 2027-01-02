import { describe, expect, it, vi } from 'vitest';
import type { CharacterContext } from '@dead-air/shared';
import { AiProviderError, Step5Provider } from '../src/ai/step5.js';

const context: CharacterContext = {
  character: {
    id: 'mercer',
    name: 'Daniel Mercer',
    channelId: '02',
    personality: 'Practical and frightened.',
    speakingStyle: 'Short, plain sentences.',
    location: 'storage',
    health: 88,
    stress: 58,
    trust: 50,
    emotion: 'afraid',
    status: 'alive',
  },
  knownFacts: ['Emergency heating is failing.'],
  privateFacts: [],
  recentConversation: [],
  importantMemories: [],
  availableActions: [{ type: 'move', target: 'generator', description: 'Move to Generator Room.' }],
  environment: {
    elapsedSeconds: 0,
    emergencyPower: 68,
    generatorOnline: false,
    stationTemperature: -18,
    adjacentRooms: ['generator'],
    roomHazards: [],
    narrativeStage: 'opening',
  },
  latestPlayerTransmission: 'Go to the generator.',
};

const validResponse = {
  dialogue: 'Copy. I am going to the generator.',
  emotion: 'anxious',
  intent: 'follow',
  action: { type: 'move', target: 'generator' },
  trustDelta: 1,
  stressDelta: 2,
  memory: 'Operator sent Mercer to the generator.',
};

function completionResponse(
  content: string,
  status = 200,
  usage?: { prompt_tokens: number; completion_tokens: number },
): Response {
  return new Response(
    JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }], usage }),
    { status, headers: { 'content-type': 'application/json' } },
  );
}

describe('Step5Provider', () => {
  it('uses the official endpoint, model, bearer auth, and strict schema', async () => {
    const fetchImpl = vi.fn(async () => completionResponse(JSON.stringify(validResponse)));
    const provider = new Step5Provider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/v1',
      model: 'step-5',
      fetchImpl,
      retryDelayMs: 0,
    });

    const result = await provider.generate(context);
    expect(result.dialogue).toBe(validResponse.dialogue);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.stepfun.com/v1/chat/completions');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe('step-5');
    expect(body.stream).toBe(false);
    expect(body.response_format.json_schema.schema.properties.dialogue).toMatchObject({ minLength: 1, maxLength: 600 });
    expect(body.response_format.json_schema.schema.properties.trustDelta).toMatchObject({ minimum: -10, maximum: 10 });
    expect(body.response_format.json_schema.schema.properties.stressDelta).toMatchObject({ minimum: -10, maximum: 20 });
    expect(body.response_format.json_schema.schema.properties.fearDelta).toMatchObject({ minimum: -10, maximum: 20 });
    expect(body.response_format.json_schema.schema.properties.moraleDelta).toMatchObject({ minimum: -10, maximum: 20 });
    expect(body.response_format.json_schema.schema.properties.relationshipDeltas).toMatchObject({ type: 'object' });
    expect(body.response_format.json_schema.schema.properties.action.properties.type.enum).toEqual(
      expect.arrayContaining(['allocate_power', 'upgrade_generator', 'treat', 'shelter', 'evacuate']),
    );
    expect(body.response_format).toMatchObject({
      type: 'json_schema',
      json_schema: { strict: true },
    });
  });

  it('rejects malformed model JSON', async () => {
    const fetchImpl = vi.fn(async () => completionResponse('not json'));
    const provider = new Step5Provider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/v1',
      model: 'step-5',
      fetchImpl,
      retryDelayMs: 0,
    });

    await expect(provider.generate(context)).rejects.toBeInstanceOf(AiProviderError);
  });

  it('retries a rate-limited request once', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(completionResponse('rate limited', 429))
      .mockResolvedValueOnce(completionResponse(JSON.stringify(validResponse)));
    const provider = new Step5Provider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/v1',
      model: 'step-5',
      fetchImpl,
      retryDelayMs: 0,
    });

    await expect(provider.generate(context)).resolves.toMatchObject({ dialogue: validResponse.dialogue });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not retry authentication failures or expose the key', async () => {
    const fetchImpl = vi.fn(async () => completionResponse('bad key test-key', 401));
    const provider = new Step5Provider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/v1',
      model: 'step-5',
      fetchImpl,
      retryDelayMs: 0,
    });

    await expect(provider.generate(context)).rejects.not.toThrow('test-key');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('fails closed on timeout', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });
    const provider = new Step5Provider({
      apiKey: 'test-key',
      baseUrl: 'https://api.stepfun.com/v1',
      model: 'step-5',
      fetchImpl,
      retryDelayMs: 0,
    });

    await expect(provider.generate(context)).rejects.toBeInstanceOf(AiProviderError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('reports token usage and configured cost estimates', async () => {
    const fetchImpl = vi.fn(async () => completionResponse(
      JSON.stringify(validResponse),
      200,
      { prompt_tokens: 120, completion_tokens: 40 },
    ));
    const provider = new Step5Provider({
      apiKey: 'test-key',
      fetchImpl,
      inputCnyPerMillionTokens: 10,
      outputCnyPerMillionTokens: 20,
    });
    const onUsage = vi.fn();

    await provider.generate(context, { onUsage });

    expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({
      inputTokens: 120,
      outputTokens: 40,
      estimatedCostCny: 0.002,
      attempts: 1,
      costConfigured: true,
    }));
  });

  it('cancels the upstream request when the caller aborts', async () => {
    const fetchImpl = vi.fn<typeof fetch>((_input, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted.', 'AbortError')), { once: true });
    }));
    const provider = new Step5Provider({ apiKey: 'test-key', fetchImpl });
    const controller = new AbortController();
    const pending = provider.generate(context, { signal: controller.signal });

    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'aborted' });
  });
});

  it('includes usage from invalid retry attempts', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(completionResponse('not json', 200, { prompt_tokens: 100, completion_tokens: 20 }))
      .mockResolvedValueOnce(completionResponse(JSON.stringify(validResponse), 200, { prompt_tokens: 100, completion_tokens: 20 }));
    const provider = new Step5Provider({ apiKey: 'test-key', fetchImpl, retryDelayMs: 0 });
    const onUsage = vi.fn();

    await provider.generate(context, { onUsage });

    expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({
      inputTokens: 200,
      outputTokens: 40,
      attempts: 2,
    }));
  });
