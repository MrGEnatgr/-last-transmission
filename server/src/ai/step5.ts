import { AiResponseSchema } from '@dead-air/shared';
import type { AiResponse, CharacterContext, EntityContext, EntityResponse, ProviderInfo } from '@dead-air/shared';
import { buildMessages } from './prompt.js';
import { buildEntityMessages, validateEntityResponse } from './entity.js';
import type { AiGenerateOptions, AiProvider } from './types.js';

const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['dialogue', 'emotion', 'intent', 'action', 'trustDelta', 'stressDelta', 'memory'],
  properties: {
    dialogue: { type: 'string', minLength: 1, maxLength: 600 },
    emotion: {
      type: 'string',
      enum: ['calm', 'anxious', 'afraid', 'angry', 'frustrated', 'confused', 'relieved', 'guarded', 'unnerved'],
    },
    intent: {
      type: 'string',
      enum: ['follow', 'refuse', 'request_clarification', 'warn', 'challenge', 'reassure', 'investigate', 'wait', 'deceive'],
    },
    action: {
      type: 'object',
      additionalProperties: false,
      required: ['type', 'target'],
      properties: {
        type: {
          type: 'string',
          enum: [
            'wait',
            'move',
            'restore_power',
            'upgrade_generator',
            'allocate_power',
            'open_door',
            'investigate',
            'treat',
            'shelter',
            'evacuate',
          ],
        },
        target: { anyOf: [{ type: 'string', minLength: 1, maxLength: 80 }, { type: 'null' }] },
      },
    },
    trustDelta: { type: 'integer', minimum: -10, maximum: 10 },
    stressDelta: { type: 'integer', minimum: -10, maximum: 20 },
    fearDelta: { type: 'integer', minimum: -10, maximum: 20 },
    fatigueDelta: { type: 'integer', minimum: -10, maximum: 20 },
    moraleDelta: { type: 'integer', minimum: -10, maximum: 20 },
    relationshipDeltas: {
      type: 'object',
      propertyNames: { enum: ['ward', 'mercer', 'park', 'sokolov', 'vale'] },
      additionalProperties: { type: 'integer', minimum: -10, maximum: 10 },
    },
    memory: { type: 'string', minLength: 1, maxLength: 240 },
  },
};

const ENTITY_RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['dialogue', 'emotion', 'intent', 'stage'],
  properties: {
    dialogue: { type: 'string', minLength: 1, maxLength: 600 },
    emotion: {
      type: 'string',
      enum: ['calm', 'anxious', 'afraid', 'angry', 'frustrated', 'confused', 'relieved', 'guarded', 'unnerved'],
    },
    intent: { type: 'string', enum: ['acknowledge', 'echo', 'warn', 'question', 'refuse', 'wait'] },
    stage: { type: 'string', enum: ['contact', 'echo', 'warning'] },
  },
};

export class AiProviderError extends Error {
  readonly status: number | null;
  readonly retryable: boolean;
  readonly code: 'http' | 'invalid_response' | 'timeout' | 'network' | 'aborted';
  readonly inputTokens: number;
  readonly outputTokens: number;

  constructor(message: string, options: { status?: number | null; retryable?: boolean; code?: AiProviderError['code']; inputTokens?: number; outputTokens?: number } = {}) {
    super(message);
    this.name = 'AiProviderError';
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? false;
    this.code = options.code ?? 'network';
    this.inputTokens = options.inputTokens ?? 0;
    this.outputTokens = options.outputTokens ?? 0;
  }
}

export interface Step5ProviderOptions {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  maxAttempts?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
  inputCnyPerMillionTokens?: number;
  outputCnyPerMillionTokens?: number;
}

export class Step5Provider implements AiProvider {
  readonly info: ProviderInfo;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly maxAttempts: number;
  private readonly retryDelayMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly inputCnyPerMillionTokens: number;
  private readonly outputCnyPerMillionTokens: number;
  private readonly costConfigured: boolean;

  constructor(options: Step5ProviderOptions) {
    if (!options.apiKey) throw new Error('Step 5 API key is required.');
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? 'https://api.stepfun.com/v1').replace(/\/$/, '');
    this.model = options.model ?? 'step-5';
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxAttempts = options.maxAttempts ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 250;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.inputCnyPerMillionTokens = options.inputCnyPerMillionTokens ?? 0;
    this.outputCnyPerMillionTokens = options.outputCnyPerMillionTokens ?? 0;
    this.costConfigured = options.inputCnyPerMillionTokens !== undefined && options.outputCnyPerMillionTokens !== undefined;
    this.info = { mode: 'step5', model: this.model, label: 'STEP 5' };
  }

  async generate(context: CharacterContext, options: Parameters<AiProvider['generate']>[1] = {}): Promise<AiResponse> {
    return this.generateWith((signal) => this.request(context, signal), options);
  }

  async generateEntity(context: EntityContext, options: AiGenerateOptions = {}): Promise<EntityResponse> {
    return this.generateWith((signal) => this.requestEntity(context, signal), options);
  }

  private async generateWith<T>(
    request: (signal?: AbortSignal) => Promise<{ response: T; inputTokens: number; outputTokens: number }>,
    options: AiGenerateOptions,
  ): Promise<T> {
    const startedAt = performance.now();
    let attempts = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    const reportUsage = () => {
      options.onUsage?.({
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
        estimatedCostCny: this.estimateCost(totalInputTokens, totalOutputTokens),
        latencyMs: Math.round(performance.now() - startedAt),
        attempts,
        costConfigured: this.costConfigured,
      });
    };
    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      attempts = attempt;
      try {
        const result = await request(options.signal);
        totalInputTokens += result.inputTokens;
        totalOutputTokens += result.outputTokens;
        reportUsage();
        return result.response;
      } catch (error) {
        if (error instanceof AiProviderError) {
          totalInputTokens += error.inputTokens;
          totalOutputTokens += error.outputTokens;
        }
        const providerError = error instanceof AiProviderError
          ? error
          : new AiProviderError('Step 5 network request failed.', { code: 'network' });
        const canRetry = providerError.retryable && attempt < this.maxAttempts;
        if (!canRetry) {
          reportUsage();
          throw providerError;
        }
        if (options.signal?.aborted) throw options.signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');
        await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs * attempt));
      }
    }

    throw new AiProviderError('Step 5 request failed.', { code: 'network' });
  }

  private estimateCost(inputTokens: number, outputTokens: number): number {
    if (!this.costConfigured) return 0;
    return (inputTokens * this.inputCnyPerMillionTokens + outputTokens * this.outputCnyPerMillionTokens) / 1_000_000;
  }

  private async request(
    context: CharacterContext,
    signal?: AbortSignal,
  ): Promise<{ response: AiResponse; inputTokens: number; outputTokens: number }> {
    const result = await this.requestJson(buildMessages(context), RESPONSE_SCHEMA, 'dead_air_radio_response', signal);
    const validated = AiResponseSchema.safeParse(result.content);
    if (!validated.success) {
      throw new AiProviderError('Step 5 returned a response outside the allowed contract.', {
        retryable: true,
        code: 'invalid_response',
      });
    }
    return { response: validated.data, inputTokens: result.inputTokens, outputTokens: result.outputTokens };
  }

  private async requestEntity(
    context: EntityContext,
    signal?: AbortSignal,
  ): Promise<{ response: EntityResponse; inputTokens: number; outputTokens: number }> {
    const result = await this.requestJson(
      buildEntityMessages(context),
      ENTITY_RESPONSE_SCHEMA,
      'dead_air_entity_response',
      signal,
    );
    const validated = validateEntityResponse(context, result.content);
    if (!validated) {
      throw new AiProviderError('Step 5 returned an invalid Channel 05 entity response.', {
        retryable: true,
        code: 'invalid_response',
      });
    }
    return { response: validated, inputTokens: result.inputTokens, outputTokens: result.outputTokens };
  }

  private async requestJson(
    messages: Array<{ role: 'system' | 'user'; content: string }>,
    schema: unknown,
    schemaName: string,
    signal?: AbortSignal,
  ): Promise<{ content: unknown; inputTokens: number; outputTokens: number }> {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort(signal?.reason);
    signal?.addEventListener('abort', abortFromCaller, { once: true });
    if (signal?.aborted) abortFromCaller();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.75,
          max_tokens: 700,
          stream: false,
          reasoning_effort: 'medium',
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: schemaName,
              strict: true,
              schema,
            },
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        throw new AiProviderError(`Step 5 returned HTTP ${response.status}.`, {
          status: response.status,
          retryable,
          code: 'http',
        });
      }

      const payload = await response.json() as {
        choices?: Array<{ finish_reason?: string; message?: { content?: unknown } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const choice = payload.choices?.[0];
      if (choice?.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') {
        const inputTokens = payload.usage?.prompt_tokens;
        const outputTokens = payload.usage?.completion_tokens;
        throw new AiProviderError('Step 5 returned an incomplete response.', {
          retryable: true,
          code: 'invalid_response',
          inputTokens: Number.isInteger(inputTokens) && Number(inputTokens) >= 0 ? Number(inputTokens) : 0,
          outputTokens: Number.isInteger(outputTokens) && Number(outputTokens) >= 0 ? Number(outputTokens) : 0,
        });
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(choice.message.content);
      } catch {
        const inputTokens = payload.usage?.prompt_tokens;
        const outputTokens = payload.usage?.completion_tokens;
        throw new AiProviderError('Step 5 returned invalid JSON.', {
          retryable: true,
          code: 'invalid_response',
          inputTokens: Number.isInteger(inputTokens) && Number(inputTokens) >= 0 ? Number(inputTokens) : 0,
          outputTokens: Number.isInteger(outputTokens) && Number(outputTokens) >= 0 ? Number(outputTokens) : 0,
        });
      }

      const inputTokens = payload.usage?.prompt_tokens;
      const outputTokens = payload.usage?.completion_tokens;
      return {
        content: parsed,
        inputTokens: Number.isInteger(inputTokens) && Number(inputTokens) >= 0 ? Number(inputTokens) : 0,
        outputTokens: Number.isInteger(outputTokens) && Number(outputTokens) >= 0 ? Number(outputTokens) : 0,
      };
    } catch (error) {
      if (error instanceof AiProviderError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        if (signal?.aborted) {
          throw new AiProviderError('Step 5 request was cancelled.', { code: 'aborted' });
        }
        throw new AiProviderError('Step 5 request timed out.', { code: 'timeout' });
      }
      throw new AiProviderError('Step 5 network request failed.', { code: 'network' });
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abortFromCaller);
    }
  }
}
