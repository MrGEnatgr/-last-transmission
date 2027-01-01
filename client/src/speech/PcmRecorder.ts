import { encodeWav } from '../audio/wav.js';

export interface PcmRecording {
  blob: Blob;
  durationMs: number;
  sampleRate: number;
}

export class PcmRecorder {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private startedAt = 0;
  private stopping: Promise<PcmRecording> | null = null;
  private starting: Promise<void> | null = null;
  private generation = 0;

  start(): Promise<void> {
    if (this.context) return Promise.resolve();
    const generation = ++this.generation;
    this.starting = this.startInternal(generation);
    return this.starting;
  }

  stop(): Promise<PcmRecording> {
    if (this.stopping) return this.stopping;
    const generation = this.generation;
    this.stopping = (async () => {
      if (this.starting) await this.starting.catch(() => undefined);
      if (generation !== this.generation) throw new DOMException('Recording was aborted.', 'AbortError');
      return this.finish();
    })();
    return this.stopping;
  }

  abort(): void {
    this.generation += 1;
    this.stopping = null;
    this.starting = null;
    this.disconnect();
  }

  private async startInternal(generation: number): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone capture is unavailable.');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (generation !== this.generation) {
      stream.getTracks().forEach((track) => track.stop());
      throw new DOMException('Recording was aborted.', 'AbortError');
    }

    try {
      this.stream = stream;
      this.context = new AudioContext();
      this.source = this.context.createMediaStreamSource(stream);
      this.processor = this.context.createScriptProcessor(4096, 1, 1);
      this.chunks = [];
      this.processor.onaudioprocess = (event) => {
        this.chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
      };
      this.source.connect(this.processor);
      this.processor.connect(this.context.destination);
      this.startedAt = performance.now();
    } catch (error) {
      this.disconnect();
      throw error;
    }
  }

  private async finish(): Promise<PcmRecording> {
    const context = this.context;
    const durationMs = Math.max(1, Math.round(performance.now() - this.startedAt));
    this.disconnect();
    if (!context) throw new Error('Microphone was not started.');
    const sampleRate = context.sampleRate;
    const totalSamples = this.chunks.reduce((total, chunk) => total + chunk.length, 0);
    const samples = new Float32Array(totalSamples);
    let offset = 0;
    for (const chunk of this.chunks) {
      samples.set(chunk, offset);
      offset += chunk.length;
    }
    this.chunks = [];
    const wav = encodeWav(samples, sampleRate);
    return { blob: new Blob([wav], { type: 'audio/wav' }), durationMs, sampleRate };
  }

  private disconnect(): void {
    if (this.processor) {
      this.processor.onaudioprocess = null;
      this.processor.disconnect();
      this.processor = null;
    }
    this.source?.disconnect();
    this.source = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.context) void this.context.close();
    this.context = null;
  }
}
