import { AudioProviderError } from './types.js';
import type {
  AsrProvider,
  AsrRequest,
  AudioFormat,
  AudioResult,
  GenProvider,
  GenRequest,
  TtsProvider,
  TtsRequest,
} from './types.js';
import { readSseEvents } from './sse.js';

interface StepFunAudioOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const CONTENT_TYPES: Record<AudioFormat, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  opus: 'audio/opus',
  pcm: 'audio/pcm',
};

abstract class StepFunAudioBase {
  protected readonly apiKey: string;
  protected readonly baseUrl: string;
  protected readonly timeoutMs: number;
  protected readonly fetchImpl: typeof fetch;

  constructor(options: StepFunAudioOptions) {
    if (!options.apiKey) throw new Error('StepFun API key is required.');
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? 'https://api.stepfun.com/v1').replace(/\/$/, '');
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  protected async openRequest(path: string, init: RequestInit, signal?: AbortSignal): Promise<{ response: Response; dispose: () => void }> {
    const controller = new AbortController();
    const abort = () => controller.abort(signal?.reason);
    if (signal?.aborted) abort();
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => controller.abort(new DOMException('Audio request timed out.', 'TimeoutError')), this.timeoutMs);
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    };

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          ...init.headers,
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new AudioProviderError(`StepFun audio returned HTTP ${response.status}.`, {
          status: response.status,
          code: 'http',
        });
      }
      return { response, dispose };
    } catch (error) {
      dispose();
      if (error instanceof AudioProviderError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new AudioProviderError('Audio request timed out or was cancelled.', { code: 'timeout' });
      }
      throw new AudioProviderError('StepFun audio network request failed.', { code: 'network' });
    }
  }

  protected async audioResult(response: Response, format: AudioFormat, model: string): Promise<AudioResult> {
    const audio = Buffer.from(await response.arrayBuffer());
    const contentType = response.headers.get('content-type')?.split(';')[0] ?? CONTENT_TYPES[format];
    if (audio.length === 0 || !contentType.startsWith('audio/')) {
      throw new AudioProviderError('StepFun audio returned an empty or non-audio response.', { code: 'invalid_response' });
    }
    return {
      audio,
      contentType,
      provider: 'STEPFUN AUDIO',
      model,
    };
  }

  protected mapAudioError(error: unknown): Error {
    if (error instanceof AudioProviderError) return error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      return new AudioProviderError('Audio request timed out or was cancelled.', { code: 'timeout' });
    }
    return new AudioProviderError('StepFun audio network request failed.', { code: 'network' });
  }
}

export class StepFunTtsProvider extends StepFunAudioBase implements TtsProvider {
  readonly model: string;

  constructor(options: StepFunAudioOptions & { model?: string }) {
    super(options);
    this.model = options.model ?? 'stepaudio-3-tts';
  }

  async synthesize(request: TtsRequest, signal?: AbortSignal): Promise<AudioResult> {
    const format = request.responseFormat ?? 'mp3';
    const { response, dispose } = await this.openRequest('/audio/speech', {
      method: 'POST',
      body: JSON.stringify({
        model: this.model,
        input: request.text,
        voice: request.voice,
        instruction: request.instruction,
        speed: request.speed,
        volume: request.volume,
        response_format: format,
        sample_rate: request.sampleRate ?? 24000,
      }),
    }, signal);
    try {
      return await this.audioResult(response, format, this.model);
    } catch (error) {
      throw this.mapAudioError(error);
    } finally {
      dispose();
    }
  }

  async *stream(request: TtsRequest, signal?: AbortSignal): AsyncIterable<Buffer> {
    const { response, dispose } = await this.openRequest('/audio/speech', {
      method: 'POST',
      headers: { Accept: 'text/event-stream' },
      body: JSON.stringify({
        model: this.model,
        input: request.text,
        voice: request.voice,
        instruction: request.instruction,
        speed: request.speed,
        volume: request.volume,
        response_format: request.responseFormat ?? 'mp3',
        sample_rate: request.sampleRate ?? 24000,
        stream_format: 'sse',
      }),
    }, signal);

    try {
      for await (const event of readSseEvents(response, signal)) {
        if (event.type === 'speech.audio.delta' && typeof event.audio === 'string') {
          yield Buffer.from(event.audio, 'base64');
        }
        if (event.type === 'speech.audio.error') {
          throw new AudioProviderError('StepFun TTS stream failed.', { code: 'invalid_response' });
        }
        if (event.type === 'speech.audio.done') return;
      }
      throw new AudioProviderError('StepFun TTS stream ended before completion.', { code: 'invalid_response' });
    } catch (error) {
      throw this.mapAudioError(error);
    } finally {
      dispose();
    }
  }
}

type AsrContainer = AudioFormat | 'ogg' | 'm4a';

function audioContainer(contentType: string): AsrContainer {
  if (contentType.includes('wav')) return 'wav';
  if (contentType.includes('mpeg') || contentType.includes('mp3')) return 'mp3';
  if (contentType.includes('ogg')) return 'ogg' as AudioFormat;
  if (contentType.includes('m4a')) return 'm4a' as AudioFormat;
  if (contentType.includes('pcm')) return 'pcm';
  throw new AudioProviderError(`Unsupported ASR audio type: ${contentType}`, { code: 'invalid_response' });
}

export class StepFunAsrProvider extends StepFunAudioBase implements AsrProvider {
  readonly model: string;

  constructor(options: StepFunAudioOptions & { model?: string }) {
    super(options);
    this.model = options.model ?? 'stepaudio-3-asr-max';
  }

  async transcribe(request: AsrRequest, signal?: AbortSignal): Promise<{ transcript: string; provider: string; model: string }> {
    const container = audioContainer(request.contentType);
    const format = container === 'pcm'
      ? { type: 'pcm', codec: 'pcm_s16le', rate: request.pcm?.rate ?? 16000, bits: request.pcm?.bits ?? 16, channel: request.pcm?.channel ?? 1 }
      : { type: container };
    const { response, dispose } = await this.openRequest('/audio/asr/sse', {
      method: 'POST',
      headers: { Accept: 'text/event-stream' },
      body: JSON.stringify({
        audio: {
          data: request.audio.toString('base64'),
          input: {
            transcription: {
              model: this.model,
              language: request.language ?? 'en',
              hotwords: request.hotwords ?? [],
              enable_itn: true,
            },
            format,
          },
        },
      }),
    }, signal);

    let accumulated = '';
    try {
      for await (const event of readSseEvents(response, signal)) {
        if (event.type === 'transcript.text.delta' && typeof event.delta === 'string') accumulated += event.delta;
        if (event.type === 'transcript.text.done' && typeof event.text === 'string') {
          return { transcript: event.text.trim(), provider: 'STEPFUN AUDIO', model: this.model };
        }
        if (event.type === 'error') {
          throw new AudioProviderError('StepFun ASR stream failed.', { code: 'invalid_response' });
        }
      }
      throw new AudioProviderError('StepFun ASR stream ended before completion.', { code: 'invalid_response' });
    } catch (error) {
      throw this.mapAudioError(error);
    } finally {
      dispose();
    }
  }
}

export class StepFunGenProvider extends StepFunAudioBase implements GenProvider {
  readonly model: string;

  constructor(options: StepFunAudioOptions & { model?: string }) {
    super(options);
    this.model = options.model ?? 'stepaudio-3-gen';
  }

  async generate(request: GenRequest, signal?: AbortSignal): Promise<AudioResult> {
    const format = request.responseFormat ?? 'wav';
    const { response, dispose } = await this.openRequest('/audio/generate', {
      method: 'POST',
      body: JSON.stringify({
        model: this.model,
        task: 'text_to_audio',
        scripts: request.scripts,
        instruction: request.instruction,
        roles: request.roles,
        response_format: format,
      }),
    }, signal);
    try {
      return await this.audioResult(response, format, this.model);
    } catch (error) {
      throw this.mapAudioError(error);
    } finally {
      dispose();
    }
  }
}
