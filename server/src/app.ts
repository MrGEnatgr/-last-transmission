import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { AudioFallbackReportSchema, AudioGenRequestSchema, EntityTransmissionInputSchema, RelayEventSchema, SessionIdSchema, SessionOptionsSchema, TransmissionInputSchema, TtsRequestSchema, toPublicGameState } from '@dead-air/shared';
import { ZodError } from 'zod';
import type { AiProvider } from './ai/types.js';
import { createAudioService } from './audio/index.js';
import type { AudioService } from './audio/service.js';
import { AudioProviderError } from './audio/types.js';
import { readWavDurationMs } from './audio/duration.js';
import { estimateAsrCostCny, estimateTtsCostCny } from './audio/spend.js';
import { AiUnavailableError, SessionError, SessionStore } from './session.js';

class ApiError extends Error {
  constructor(message: string, readonly status = 400, readonly code = 'bad_request') {
    super(message);
    this.name = 'ApiError';
  }
}

interface RateRecord {
  count: number;
  resetAt: number;
}

export interface CreateAppOptions {
  provider: AiProvider;
  sessionStore?: SessionStore;
  audioService?: AudioService;
  rateLimitPerMinute?: number;
  sessionRateLimitPerMinute?: number;
  maxRequestsPerSession?: number;
  maxAudioRequestsPerSession?: number;
  maxConcurrentAudioRequestsPerSession?: number;
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > 16_384) throw new ApiError('Request body is too large.', 413, 'payload_too_large');
    chunks.push(buffer);
  }
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError('Request body must be valid JSON.', 400, 'invalid_json');
  }
}

async function readBody(request: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBytes) throw new ApiError('Audio upload is too large.', 413, 'payload_too_large');
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function requestSignal(request: IncomingMessage, response: ServerResponse): AbortSignal {
  const controller = new AbortController();
  response.on('close', () => controller.abort());
  request.on('aborted', () => controller.abort());
  return controller.signal;
}

function sendAudio(response: ServerResponse, audio: Buffer, contentType: string, provider: string, latencyMs: number, cached: boolean): void {
  const safeProvider = provider.replace(/[^\x20-\x7E]/g, '-');
  response.writeHead(200, {
    'content-type': contentType,
    'content-length': audio.length,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-audio-provider': safeProvider,
    'x-audio-latency-ms': String(latencyMs),
    'x-audio-cached': cached ? '1' : '0',
  });
  response.end(audio);
}

function sessionIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/api\/session\/([^/]+)(?:\/(transmit|entity|restart|fallback|relay-event))?$/);
  if (!match) return null;
  const parsed = SessionIdSchema.safeParse(match[1]);
  return parsed.success ? parsed.data : null;
}

export function createApp(options: CreateAppOptions): Server {
  const provider = options.provider;
  const store = options.sessionStore ?? new SessionStore(provider, {
    maxRequestsPerSession: options.maxRequestsPerSession,
    maxAudioRequestsPerSession: options.maxAudioRequestsPerSession,
    maxConcurrentAudioRequestsPerSession: options.maxConcurrentAudioRequestsPerSession,
  });
  const audio = options.audioService ?? createAudioService();
  const rateLimit = options.rateLimitPerMinute ?? 60;
  const sessionRateLimit = options.sessionRateLimitPerMinute ?? 10;
  const rates = new Map<string, RateRecord>();

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const ip = request.socket.remoteAddress ?? 'local';
      const now = Date.now();
      for (const [key, value] of rates) {
        if (value.resetAt <= now) rates.delete(key);
      }

      const rateGroup = request.method === 'POST' && url.pathname === '/api/session'
        ? 'session'
        : request.method === 'POST' && /^\/api\/session\/[^/]+\/(transmit|entity|relay-event)$/.test(url.pathname)
          ? 'transmission'
          : request.method === 'POST' && /^\/api\/audio\/(tts|tts\/stream|asr|generate)$/.test(url.pathname)
            ? 'audio'
            : null;
      if (rateGroup) {
        const key = `${ip}:${rateGroup}`;
        const limit = rateGroup === 'session' ? sessionRateLimit : rateLimit;
        const rate = rates.get(key);
        if (!rate) {
          rates.set(key, { count: 1, resetAt: now + 60_000 });
        } else {
          rate.count += 1;
          if (rate.count > limit) {
            sendJson(response, 429, { error: { code: 'rate_limited', message: 'Too many requests.' } });
            return;
          }
        }
      }

      if (request.method === 'GET' && url.pathname === '/api/health') {
        sendJson(response, 200, {
          ok: true,
          provider: provider.info,
          capabilities: { voice: true, textFallback: true, facilityMap: true },
        });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/audio/diagnostics') {
        sendJson(response, 200, audio.diagnostics());
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/audio/tts') {
        const parsed = TtsRequestSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid TTS request.', 400, 'invalid_tts_request');
        }
        const sessionId = parsed.data.sessionId;
        store.assertSession(sessionId);
        const releaseAudio = store.beginAudioRequest(sessionId);
        let result;
        try {
          result = await audio.synthesize(
            parsed.data.text,
            parsed.data.survivorId,
            {
              instruction: parsed.data.instruction,
              cacheKey: parsed.data.cacheKey,
              responseFormat: parsed.data.responseFormat,
              sampleRate: parsed.data.sampleRate,
              speed: parsed.data.speed,
              volume: parsed.data.volume,
            },
            requestSignal(request, response),
          );
        } catch (error) {
          store.recordAudioFailure(sessionId);
          throw error;
        } finally {
          releaseAudio();
        }
        const cost = audio.diagnostics().mode === 'stepaudio' && !result.cached
          ? estimateTtsCostCny(parsed.data.text)
          : 0;
        store.recordAudioUsage(sessionId, result.latencyMs, cost);
        sendAudio(response, result.audio, result.contentType, result.provider, result.latencyMs, result.cached);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/audio/tts/stream') {
        const parsed = TtsRequestSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid TTS request.', 400, 'invalid_tts_request');
        }
        const sessionId = parsed.data.sessionId;
        store.assertSession(sessionId);
        const releaseAudio = store.beginAudioRequest(sessionId);
        response.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache',
          connection: 'keep-alive',
          'x-content-type-options': 'nosniff',
        });
        const startedAt = performance.now();
        try {
          for await (const chunk of audio.stream(
            parsed.data.text,
            parsed.data.survivorId,
            {
              instruction: parsed.data.instruction,
              responseFormat: parsed.data.responseFormat,
              sampleRate: parsed.data.sampleRate,
              speed: parsed.data.speed,
              volume: parsed.data.volume,
            },
            requestSignal(request, response),
          )) {
            response.write(`data: ${JSON.stringify({ type: 'speech.audio.delta', audio: chunk.toString('base64') })}\n\n`);
          }
          const cost = audio.diagnostics().mode === 'stepaudio' ? estimateTtsCostCny(parsed.data.text) : 0;
          store.recordAudioUsage(sessionId, Math.round(performance.now() - startedAt), cost);
          response.write('data: {"type":"speech.audio.done","audio":""}\n\n');
          response.end();
        } catch (error) {
          store.recordAudioFailure(sessionId);
          response.write(`data: ${JSON.stringify({ type: 'speech.audio.error', message: error instanceof Error ? error.message : 'Stream failed.' })}\n\n`);
          response.end();
        } finally {
          releaseAudio();
        }
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/audio/asr') {
        const signal = requestSignal(request, response);
        const contentType = request.headers['content-type'] ?? '';
        if (!contentType.startsWith('multipart/form-data')) {
          throw new ApiError('ASR upload must use multipart/form-data.', 400, 'invalid_audio_upload');
        }
        const body = await readBody(request, 12 * 1024 * 1024);
        signal.throwIfAborted();
        const form = await new Response(new Uint8Array(body), { headers: { 'content-type': contentType } }).formData();
        signal.throwIfAborted();
        const file = form.get('audio');
        if (!(file instanceof File)) throw new ApiError('Audio file is required.', 400, 'invalid_audio_upload');
        const audioBuffer = Buffer.from(await file.arrayBuffer());
        if (file.type !== 'audio/wav' && !file.name.toLowerCase().endsWith('.wav')) {
          throw new ApiError('ASR uploads must be WAV files.', 400, 'invalid_audio_upload');
        }
        const durationMs = readWavDurationMs(audioBuffer);
        if (durationMs === null || durationMs <= 0 || durationMs > 60_000) {
          throw new ApiError('Audio duration must be between 1 and 60000 ms.', 400, 'invalid_audio_duration');
        }
        const claimedDuration = request.headers['x-audio-duration-ms'];
        if (claimedDuration) {
          const claimed = Number(claimedDuration);
          if (!Number.isFinite(claimed) || Math.abs(claimed - durationMs) > Math.max(500, durationMs * 0.1)) {
            throw new ApiError('Audio duration header does not match the WAV data.', 400, 'invalid_audio_duration');
          }
        }
        const rawSessionId = form.get('sessionId');
        const parsedSessionId = typeof rawSessionId === 'string' ? SessionIdSchema.safeParse(rawSessionId) : null;
        if (!parsedSessionId?.success) {
          throw new ApiError('A valid session ID is required for audio attribution.', 400, 'invalid_session_id');
        }
        const sessionId = parsedSessionId.data;
        store.assertSession(sessionId);
        const releaseAudio = store.beginAudioRequest(sessionId);
        let result;
        try {
          result = await audio.transcribe({
            audio: audioBuffer,
            contentType: file.type || 'audio/wav',
            durationMs,
            language: 'en',
            hotwords: ['Vesper', 'Mercer', 'Ward', 'Park', 'Sokolov'],
          }, signal);
        } catch (error) {
          store.recordAudioFailure(sessionId);
          throw error;
        } finally {
          releaseAudio();
        }
        const cost = audio.diagnostics().mode === 'stepaudio' ? estimateAsrCostCny(durationMs) : 0;
        store.recordAudioUsage(sessionId, result.latencyMs, cost);
        sendJson(response, 200, result);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/audio/generate') {
        if (!audio.diagnostics().limits.allowGeneration) {
          throw new ApiError('Audio generation is disabled.', 403, 'audio_generation_disabled');
        }
        const parsed = AudioGenRequestSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid audio generation request.', 400, 'invalid_audio_generation');
        }
        const result = await audio.generate({
          scripts: parsed.data.scripts,
          instruction: parsed.data.instruction,
          roles: parsed.data.roles,
          responseFormat: parsed.data.responseFormat,
        }, requestSignal(request, response));
        sendAudio(response, result.audio, result.contentType, result.provider, result.latencyMs, false);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/session') {
        const parsed = SessionOptionsSchema.safeParse((await readJson(request)) ?? {});
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid session options.', 400, 'invalid_session_options');
        }
        sendJson(response, 201, { state: toPublicGameState(store.create(parsed.data)) });
        return;
      }

      const sessionId = sessionIdFromPath(url.pathname);
      if (sessionId && request.method === 'GET' && url.pathname === `/api/session/${sessionId}`) {
        sendJson(response, 200, { state: toPublicGameState(store.get(sessionId)) });
        return;
      }

      if (sessionId && request.method === 'POST' && url.pathname === `/api/session/${sessionId}/restart`) {
        sendJson(response, 200, { state: toPublicGameState(store.restart(sessionId)) });
        return;
      }

      if (sessionId && request.method === 'POST' && url.pathname === `/api/session/${sessionId}/transmit`) {
        const parsed = TransmissionInputSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid transmission.', 400, 'invalid_transmission');
        }
        const result = await store.transmit(sessionId, parsed.data, requestSignal(request, response));
        sendJson(response, 200, { ...result, state: toPublicGameState(result.state) });
        return;
      }

      if (sessionId && request.method === 'POST' && url.pathname === `/api/session/${sessionId}/entity`) {
        const parsed = EntityTransmissionInputSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid entity transmission.', 400, 'invalid_entity_transmission');
        }
        const result = await store.transmitEntity(sessionId, parsed.data, requestSignal(request, response));
        sendJson(response, 200, { ...result, state: toPublicGameState(result.state) });
        return;
      }

      if (sessionId && request.method === 'POST' && url.pathname === `/api/session/${sessionId}/relay-event`) {
        const parsed = RelayEventSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid relay event.', 400, 'invalid_relay_event');
        }
        const state = store.applyRelayEvent(sessionId, parsed.data);
        sendJson(response, 200, { state: toPublicGameState(state) });
        return;
      }

      if (sessionId && request.method === 'POST' && url.pathname === `/api/session/${sessionId}/fallback`) {
        const parsed = AudioFallbackReportSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new ApiError(parsed.error.issues[0]?.message ?? 'Invalid fallback report.', 400, 'invalid_fallback_report');
        }
        store.recordAudioFallback(sessionId, parsed.data.operation);
        sendJson(response, 200, { ok: true });
        return;
      }

      sendJson(response, 404, { error: { code: 'not_found', message: 'Endpoint not found.' } });
    } catch (error) {
      if (error instanceof ZodError) {
        sendJson(response, 400, { error: { code: 'validation_error', message: 'Invalid request.' } });
        return;
      }
      if (error instanceof ApiError) {
        sendJson(response, error.status, { error: { code: error.code, message: error.message } });
        return;
      }
      if (error instanceof SessionError) {
        sendJson(response, error.status, { error: { code: 'session_error', message: error.message } });
        return;
      }
      if (error instanceof AiUnavailableError) {
        sendJson(response, 503, { error: { code: 'ai_unavailable', message: error.message } });
        return;
      }
      if (error instanceof AudioProviderError) {
        sendJson(response, 503, { error: { code: 'audio_unavailable', message: 'Audio provider unavailable. Use browser or text fallback.' } });
        return;
      }
      if (error instanceof Error && /spending limit/i.test(error.message)) {
        sendJson(response, 503, { error: { code: 'audio_budget_exceeded', message: 'Audio spending limit reached.' } });
        return;
      }
      console.error('DEAD AIR API error:', error instanceof Error ? error.message : 'Unknown error');
      sendJson(response, 500, { error: { code: 'internal_error', message: 'Internal server error.' } });
    }
  });

  server.requestTimeout = 30_000;
  server.headersTimeout = 10_000;
  return server;
}
