import { transcribeAudio } from '../api/audio.js';
import { PcmRecorder } from './PcmRecorder.js';
import type { PcmRecording } from './PcmRecorder.js';
import type { RecognitionCallbacks, SpeechRecognitionProvider } from './types.js';

interface RecorderLike {
  start(): Promise<void>;
  stop(): Promise<PcmRecording>;
  abort(): void;
}

interface ServerSpeechRecognitionOptions {
  recorderFactory?: () => RecorderLike;
  transcribe?: typeof transcribeAudio;
  sessionId?: () => string | null;
  onFallback?: () => void;
}

export class ServerSpeechRecognitionProvider implements SpeechRecognitionProvider {
  private recorder: RecorderLike | null = null;
  private callbacks: RecognitionCallbacks | null = null;
  private controller: AbortController | null = null;
  private generation = 0;
  private readonly recorderFactory: () => RecorderLike;
  private readonly transcribe: typeof transcribeAudio;
  private readonly sessionId?: () => string | null;
  private readonly onFallback?: () => void;

  constructor(options: ServerSpeechRecognitionOptions = {}) {
    this.recorderFactory = options.recorderFactory ?? (() => new PcmRecorder());
    this.transcribe = options.transcribe ?? transcribeAudio;
    this.sessionId = options.sessionId;
    this.onFallback = options.onFallback;
  }

  isSupported(): boolean {
    return typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof AudioContext !== 'undefined';
  }

  start(callbacks: RecognitionCallbacks): void {
    this.abort();
    const generation = this.generation;
    this.callbacks = callbacks;
    this.recorder = this.recorderFactory();
    void this.recorder.start().catch((error: unknown) => {
      if (generation !== this.generation) return;
      callbacks.onError(error instanceof Error ? error.message : 'Microphone capture failed.');
    });
  }

  stop(): void {
    const recorder = this.recorder;
    const callbacks = this.callbacks;
    const generation = this.generation;
    if (!recorder || !callbacks) return;
    this.recorder = null;
    this.callbacks = null;
    void this.finish(recorder, callbacks, generation);
  }

  abort(): void {
    this.generation += 1;
    this.recorder?.abort();
    this.recorder = null;
    this.callbacks = null;
    this.controller?.abort();
    this.controller = null;
  }

  private async finish(recorder: RecorderLike, callbacks: RecognitionCallbacks, generation: number): Promise<void> {
    try {
      const recording = await recorder.stop();
      if (generation !== this.generation) return;
      const controller = new AbortController();
      this.controller = controller;
      const result = await this.transcribe(
        recording.blob,
        recording.durationMs,
        controller.signal,
        this.sessionId?.() ?? undefined,
      );
      if (generation !== this.generation) return;
      if (!result.transcript.trim()) {
        callbacks.onError('No speech detected. Type a transmission instead.');
        return;
      }
      callbacks.onTranscript(result.transcript.trim(), true);
      callbacks.onEnd();
    } catch (error) {
      if (generation !== this.generation) return;
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.onFallback?.();
      callbacks.onError(error instanceof Error ? error.message : 'StepAudio ASR failed. Use text fallback.');
    } finally {
      if (generation === this.generation) this.controller = null;
    }
  }
}
