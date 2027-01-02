import { randomUUID } from 'node:crypto';
import {
  advanceSimulation,
  applyResponse,
  applyRelayPowerRestored,
  applyEntityExchange,
  createInitialState,
} from '@dead-air/shared';
import type {
  AiResponse,
  EntityResponse,
  EntityTransmissionInput,
  EntityTransmissionResult,
  GameState,
  RelayEvent,
  SurvivorId,
  TransmissionInput,
  TransmissionResult,
} from '@dead-air/shared';
import type { InitialStateOptions } from '@dead-air/shared';
import { buildEntityContext, createDeterministicEntityResponse, validateEntityResponse } from './ai/entity.js';
import { buildCharacterContext } from './ai/prompt.js';
import { AiProviderError } from './ai/step5.js';
import type { AiProvider, AiUsage } from './ai/types.js';

export interface SessionStoreOptions {
  maxRequestsPerSession?: number;
  maxAudioRequestsPerSession?: number;
  maxConcurrentAudioRequestsPerSession?: number;
}

interface CachedRequest {
  channelId: string;
  transcript: string;
  result: TransmissionResult;
}

interface CachedEntityRequest {
  transcript: string;
  result: EntityTransmissionResult;
}

export class SessionError extends Error {
  readonly status: number;

  constructor(message: string, status = 404) {
    super(message);
    this.name = 'SessionError';
    this.status = status;
  }
}

export class AiUnavailableError extends Error {
  readonly status = 503;

  constructor() {
    super('Radio intelligence is temporarily unavailable.');
    this.name = 'AiUnavailableError';
  }
}

interface SessionRecord {
  state: GameState;
  lastAdvancedAt: number;
  options: InitialStateOptions;
  requests: Map<string, CachedRequest>;
  entityRequests: Map<string, CachedEntityRequest>;
  activeAudioRequests: number;
}

export class SessionStore {
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly queues = new Map<string, Promise<void>>();
  private readonly maxSessions = 100;

  constructor(
    private readonly provider: AiProvider,
    private readonly storeOptions: SessionStoreOptions = {},
  ) {}

  create(options: InitialStateOptions = {}): GameState {
    if (this.sessions.size >= this.maxSessions) {
      const oldest = this.sessions.keys().next().value;
      if (oldest) this.sessions.delete(oldest);
    }
    const sessionId = randomUUID();
    const state = createInitialState(sessionId, this.provider.info, options);
    this.sessions.set(sessionId, {
      state,
      lastAdvancedAt: Date.now(),
      options: { ...options },
      requests: new Map(),
      entityRequests: new Map(),
      activeAudioRequests: 0,
    });
    return state;
  }

  get(sessionId: string): GameState {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    record.state = this.advance(record);
    return record.state;
  }

  assertSession(sessionId: string): void {
    if (!this.sessions.has(sessionId)) throw new SessionError('Session not found.');
  }

  restart(sessionId: string): GameState {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    this.sessions.delete(sessionId);
    return this.create(record.options);
  }

  applyRelayEvent(sessionId: string, event: RelayEvent): GameState {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    this.advance(record);
    if (!record.state.relayEncounter) throw new SessionError('Relay events require a Relay 04 encounter.', 409);
    if (record.state.ending) throw new SessionError('Incident is already complete.', 409);
    if (event.type === 'power_restored') applyRelayPowerRestored(record.state);
    record.lastAdvancedAt = Date.now();
    return record.state;
  }

  transmit(sessionId: string, input: TransmissionInput, signal?: AbortSignal): Promise<TransmissionResult> {
    return this.enqueue(sessionId, () => this.transmitInternal(sessionId, input, signal));
  }

  transmitEntity(
    sessionId: string,
    input: EntityTransmissionInput,
    signal?: AbortSignal,
  ): Promise<EntityTransmissionResult> {
    return this.enqueue(sessionId, () => this.transmitEntityInternal(sessionId, input, signal));
  }

  private enqueue<T>(sessionId: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(sessionId) ?? Promise.resolve();
    const result = previous
      .catch(() => undefined)
      .then(operation);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.queues.set(sessionId, tail);
    void tail.finally(() => {
      if (this.queues.get(sessionId) === tail) this.queues.delete(sessionId);
    });
    return result;
  }

  private async transmitInternal(
    sessionId: string,
    input: TransmissionInput,
    signal?: AbortSignal,
  ): Promise<TransmissionResult> {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    signal?.throwIfAborted();
    if (input.channelId === '05') {
      throw new SessionError('Channel 05 requires the entity transmission endpoint.', 409);
    }
    if (input.requestId) {
      const cached = record.requests.get(input.requestId);
      if (cached) {
        if (cached.channelId !== input.channelId || cached.transcript !== input.transcript) {
          throw new SessionError('Request ID was already used for a different transmission.', 409);
        }
        return cached.result;
      }
    }
    const maxRequests = this.storeOptions.maxRequestsPerSession ?? 100;
    if (record.state.usage.requests >= maxRequests) {
      throw new SessionError('Session request limit reached.', 429);
    }
    this.advance(record);
    if (record.state.ending) throw new SessionError('Incident is already complete.', 409);
    const state = record.state;
    const survivorEntry = Object.values(state.survivors).find(
      (survivor) => survivor.channelId === input.channelId,
    );

    if (!survivorEntry) throw new SessionError('Channel not registered.', 404);
    if (!survivorEntry.radioConnected) throw new SessionError('Channel has no active signal.', 409);
    if (survivorEntry.id === 'vale' && !state.flags.fifthSignal) {
      throw new SessionError('Channel 05 is not yet receiving.', 409);
    }

    const survivorId = survivorEntry.id as SurvivorId;
    const context = buildCharacterContext(state, survivorId, input.transcript);

    const startedAt = performance.now();
    let reportedUsage: AiUsage | null = null;
    record.state.usage.requests += 1;
    let aiResponse;
    try {
      const generation = this.provider.generate(context, {
        signal,
        onUsage: (usage) => {
          reportedUsage = usage;
        },
      });
      aiResponse = signal
        ? await new Promise<AiResponse>((resolve, reject) => {
            const onAbort = () => reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'));
            signal.addEventListener('abort', onAbort, { once: true });
            generation.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
          })
        : await generation;
    } catch (error) {
      const cancelled = Boolean(signal?.aborted);
      this.recordAiUsage(record, reportedUsage, Math.round(performance.now() - startedAt), !cancelled);
      if (signal?.aborted) throw signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');
      if (error instanceof AiProviderError) throw new AiUnavailableError();
      throw error;
    }

    this.recordAiUsage(record, reportedUsage, Math.round(performance.now() - startedAt), false);
    signal?.throwIfAborted();
    if (this.sessions.get(sessionId) !== record) {
      throw new SessionError('Session restarted during transmission.', 409);
    }

    this.advance(record);
    if (record.state.ending) throw new SessionError('Incident completed while the transmission was in flight.', 409);
    const applied = applyResponse(record.state, survivorId, input.transcript, aiResponse);
    record.state = applied.state;
    record.lastAdvancedAt = Date.now();

    const result = {
      state: applied.state,
      response: applied.response,
      actionResult: applied.actionResult,
      provider: this.provider.info,
    };
    if (input.requestId) {
      record.requests.set(input.requestId, {
        channelId: input.channelId,
        transcript: input.transcript,
        result,
      });
      if (record.requests.size > 100) {
        const oldest = record.requests.keys().next().value;
        if (oldest) record.requests.delete(oldest);
      }
    }
    return result;
  }

  private async transmitEntityInternal(
    sessionId: string,
    input: EntityTransmissionInput,
    signal?: AbortSignal,
  ): Promise<EntityTransmissionResult> {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    signal?.throwIfAborted();
    if (input.requestId) {
      const cached = record.entityRequests.get(input.requestId);
      if (cached) {
        if (cached.transcript !== input.transcript) {
          throw new SessionError('Request ID was already used for a different entity transmission.', 409);
        }
        return cached.result;
      }
    }
    const maxRequests = this.storeOptions.maxRequestsPerSession ?? 100;
    if (record.state.usage.requests >= maxRequests) {
      throw new SessionError('Session request limit reached.', 429);
    }
    this.advance(record);
    if (record.state.ending) throw new SessionError('Incident is already complete.', 409);
    if (!record.state.flags.fifthSignal || !record.state.survivors.vale.radioConnected) {
      throw new SessionError('Channel 05 is not yet receiving.', 409);
    }

    const context = buildEntityContext(record.state, input.transcript);
    const startedAt = performance.now();
    let reportedUsage: AiUsage | null = null;
    let response: EntityResponse;
    let fallback = false;
    let failed = false;
    record.state.usage.requests += 1;
    try {
      if (!this.provider.generateEntity) {
        response = createDeterministicEntityResponse(context);
        fallback = true;
      } else {
        const generation = this.provider.generateEntity(context, {
          signal,
          onUsage: (usage) => {
            reportedUsage = usage;
          },
        });
        const output = signal
          ? await new Promise<EntityResponse>((resolve, reject) => {
              const onAbort = () => reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'));
              signal.addEventListener('abort', onAbort, { once: true });
              generation.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
            })
          : await generation;
        const validated = validateEntityResponse(context, output);
        if (!validated) {
          throw new AiProviderError('Channel 05 provider returned an invalid entity response.', {
            retryable: true,
            code: 'invalid_response',
          });
        }
        response = validated;
      }
    } catch {
      const cancelled = Boolean(signal?.aborted);
      this.recordAiUsage(record, reportedUsage, Math.round(performance.now() - startedAt), !cancelled);
      if (cancelled) throw signal?.reason ?? new DOMException('The operation was aborted.', 'AbortError');
      failed = true;
      fallback = true;
      response = createDeterministicEntityResponse(context);
    }

    if (!failed) {
      this.recordAiUsage(record, reportedUsage, Math.round(performance.now() - startedAt), false);
    }
    if (fallback) record.state.usage.fallbacks += 1;
    signal?.throwIfAborted();
    if (this.sessions.get(sessionId) !== record) {
      throw new SessionError('Session restarted during entity transmission.', 409);
    }
    this.advance(record);
    if (record.state.ending) throw new SessionError('Incident completed while the entity transmission was in flight.', 409);
    const freshContext = buildEntityContext(record.state, input.transcript);
    if (freshContext.stage !== context.stage) {
      response = createDeterministicEntityResponse(freshContext);
      fallback = true;
      record.state.usage.fallbacks += 1;
    }
    record.state = applyEntityExchange(record.state, input.transcript, response);
    record.lastAdvancedAt = Date.now();

    const result: EntityTransmissionResult = {
      state: record.state,
      response,
      provider: this.provider.info,
      fallback,
    };
    if (input.requestId) {
      record.entityRequests.set(input.requestId, { transcript: input.transcript, result });
      if (record.entityRequests.size > 100) {
        const oldest = record.entityRequests.keys().next().value;
        if (oldest) record.entityRequests.delete(oldest);
      }
    }
    return result;
  }

  recordAudioUsage(
    sessionId: string,
    latencyMs: number,
    estimatedCostCny = 0,
  ): void {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    record.state.usage.audioLatencyMs += Math.max(0, latencyMs);
    record.state.usage.audioEstimatedCostCny += Math.max(0, estimatedCostCny);
  }

  beginAudioRequest(sessionId: string): () => void {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    const maxRequests = this.storeOptions.maxAudioRequestsPerSession ?? 100;
    const maxConcurrent = this.storeOptions.maxConcurrentAudioRequestsPerSession ?? 2;
    if (record.state.usage.audioRequests >= maxRequests) {
      throw new SessionError('Session audio request limit reached.', 429);
    }
    if (record.activeAudioRequests >= maxConcurrent) {
      throw new SessionError('Too many concurrent audio requests for this session.', 429);
    }
    record.state.usage.audioRequests += 1;
    record.activeAudioRequests += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      record.activeAudioRequests = Math.max(0, record.activeAudioRequests - 1);
    };
  }

  recordAudioFailure(sessionId: string): void {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    record.state.usage.audioFailures += 1;
  }

  recordAudioFallback(sessionId: string, operation: 'asr' | 'tts'): void {
    const record = this.sessions.get(sessionId);
    if (!record) throw new SessionError('Session not found.');
    record.state.usage.fallbacks += 1;
    record.state.usage.audioFallbacks += 1;
    if (operation === 'asr') record.state.usage.audioAsrFallbacks += 1;
    else record.state.usage.audioTtsFallbacks += 1;
  }

  private recordAiUsage(
    record: SessionRecord,
    usage: AiUsage | null,
    measuredLatencyMs: number,
    failed: boolean,
  ): void {
    const latencyMs = usage?.latencyMs ?? measuredLatencyMs;
    record.state.usage.totalLatencyMs += Math.max(0, latencyMs);
    record.state.usage.lastLatencyMs = Math.max(0, latencyMs);
    record.state.usage.inputTokens += usage?.inputTokens ?? 0;
    record.state.usage.outputTokens += usage?.outputTokens ?? 0;
    record.state.usage.estimatedCostCny += usage?.estimatedCostCny ?? 0;
    record.state.usage.costConfigured ||= usage?.costConfigured ?? false;
    if (failed) record.state.usage.failures += 1;
  }

  private advance(record: SessionRecord): GameState {
    const now = Date.now();
    const realDeltaSeconds = Math.max(0, (now - record.lastAdvancedAt) / 1000);
    const protectedDeltaSeconds = Math.min(realDeltaSeconds, 5);
    record.lastAdvancedAt = now;
    record.state = advanceSimulation(record.state, protectedDeltaSeconds * record.state.simulationSpeed);
    return record.state;
  }
}
