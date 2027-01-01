import { describe, expect, it, vi } from 'vitest';
import { ServerSpeechRecognitionProvider } from './ServerSpeechRecognitionProvider.js';

interface FakeRecording {
  blob: Blob;
  durationMs: number;
  sampleRate: number;
}

class FakeRecorder {
  startPromise: Promise<void>;
  stopPromise: Promise<FakeRecording>;
  abort = vi.fn();
  resolveStart: () => void;
  resolveStop: (value: FakeRecording) => void;
  constructor() {
    let resolveStart: () => void = () => undefined;
    let resolveStop: (value: FakeRecording) => void = () => undefined;
    this.startPromise = new Promise((resolve) => { resolveStart = resolve; });
    this.stopPromise = new Promise((resolve) => { resolveStop = resolve; });
    this.resolveStart = resolveStart;
    this.resolveStop = resolveStop;
  }
  start() { return this.startPromise; }
  stop() { return this.stopPromise; }
}

describe('ServerSpeechRecognitionProvider cancellation', () => {
  it('does not start callbacks or upload when aborted during microphone startup', async () => {
    const recorder = new FakeRecorder();
    const transcribe = vi.fn();
    const provider = new ServerSpeechRecognitionProvider({
      recorderFactory: () => recorder,
      transcribe,
    });
    const onError = vi.fn();
    const onTranscript = vi.fn();

    provider.start({ onTranscript, onError, onEnd: vi.fn() });
    provider.abort();
    recorder.resolveStart();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(recorder.abort).toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(onTranscript).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it('does not upload when aborted while the recorder is stopping', async () => {
    const recorder = new FakeRecorder();
    const transcribe = vi.fn();
    const provider = new ServerSpeechRecognitionProvider({
      recorderFactory: () => recorder,
      transcribe,
    });
    const onTranscript = vi.fn();

    provider.start({ onTranscript, onError: vi.fn(), onEnd: vi.fn() });
    recorder.resolveStart();
    await Promise.resolve();
    provider.stop();
    provider.abort();
    recorder.resolveStop({ blob: new Blob(['wav']), durationMs: 1000, sampleRate: 16000 });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(transcribe).not.toHaveBeenCalled();
    expect(onTranscript).not.toHaveBeenCalled();
  });
});
