export type AudioFormat = 'mp3' | 'wav' | 'flac' | 'opus' | 'pcm';

export interface AudioResult {
  audio: Buffer;
  contentType: string;
  provider: string;
  model: string;
}

export interface TtsRequest {
  text: string;
  voice: string;
  instruction?: string;
  speed?: number;
  volume?: number;
  responseFormat?: AudioFormat;
  sampleRate?: number;
}

export interface TtsProvider {
  synthesize(request: TtsRequest, signal?: AbortSignal): Promise<AudioResult>;
  stream(request: TtsRequest, signal?: AbortSignal): AsyncIterable<Buffer>;
}

export interface AsrRequest {
  audio: Buffer;
  contentType: string;
  durationMs: number;
  language?: string;
  hotwords?: string[];
  pcm?: { rate: number; bits: number; channel: number };
}

export interface AsrProvider {
  transcribe(request: AsrRequest, signal?: AbortSignal): Promise<{ transcript: string; provider: string; model: string }>;
}

export interface GenRequest {
  scripts: Array<{ text: string; speaker?: string }>;
  instruction?: string;
  roles?: Array<{ name: string; description: string }>;
  responseFormat?: AudioFormat;
}

export interface GenProvider {
  generate(request: GenRequest, signal?: AbortSignal): Promise<AudioResult>;
}

export class AudioProviderError extends Error {
  readonly status: number | null;
  readonly code: 'http' | 'invalid_response' | 'timeout' | 'network' | 'unavailable';

  constructor(
    message: string,
    options: { status?: number | null; code?: AudioProviderError['code'] } = {},
  ) {
    super(message);
    this.name = 'AudioProviderError';
    this.status = options.status ?? null;
    this.code = options.code ?? 'network';
  }
}
