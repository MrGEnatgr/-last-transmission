export type AudioOperation = 'asr' | 'tts' | 'gen';

export interface LatencySummary {
  count: number;
  p50Ms: number;
  p95Ms: number;
  lastMs: number;
}

export class LatencyTracker {
  private readonly samples: Record<AudioOperation, number[]> = { asr: [], tts: [], gen: [] };

  record(operation: AudioOperation, durationMs: number): void {
    this.samples[operation].push(Math.max(0, durationMs));
    if (this.samples[operation].length > 100) this.samples[operation].shift();
  }

  snapshot(): Record<AudioOperation, LatencySummary> {
    return {
      asr: this.summarize(this.samples.asr),
      tts: this.summarize(this.samples.tts),
      gen: this.summarize(this.samples.gen),
    };
  }

  private summarize(values: number[]): LatencySummary {
    if (values.length === 0) return { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 };
    const sorted = [...values].sort((a, b) => a - b);
    return {
      count: values.length,
      p50Ms: Math.round(sorted[Math.floor(sorted.length * 0.5)]),
      p95Ms: Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]),
      lastMs: Math.round(values.at(-1) ?? 0),
    };
  }
}
