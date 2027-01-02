export interface PerformanceSample {
  frameMs: number;
  physicsMs?: number;
  submitMs?: number;
}

export interface RendererStats {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface PerformanceSnapshot {
  frames: number;
  averageFrameMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  fps: number;
  onePercentLowFps: number;
  p95PhysicsMs: number;
  p95SubmitMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface PerformanceReport extends PerformanceSnapshot {
  preset: string;
  view: string;
  resolution: string;
  devicePixelRatio: number;
}

interface PerformanceMonitorOptions {
  windowSize?: number;
}

const percentile = (values: number[], ratio: number): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
};

export class PerformanceMonitor {
  private readonly windowSize: number;
  private readonly samples: PerformanceSample[] = [];
  private rendererStats: RendererStats = { drawCalls: 0, triangles: 0, geometries: 0, textures: 0 };

  constructor(options: PerformanceMonitorOptions = {}) {
    this.windowSize = Math.max(1, options.windowSize ?? 300);
  }

  recordFrame(frameMs: number, cpu: { physicsMs?: number; submitMs?: number } = {}): void {
    if (!Number.isFinite(frameMs) || frameMs < 0) return;
    this.samples.push({ frameMs, ...cpu });
    if (this.samples.length > this.windowSize) this.samples.shift();
  }

  setRendererStats(stats: RendererStats): void {
    this.rendererStats = { ...stats };
  }

  snapshot(): PerformanceSnapshot {
    const frameTimes = this.samples.map((sample) => sample.frameMs);
    const physicsTimes = this.samples.flatMap((sample) => sample.physicsMs === undefined ? [] : [sample.physicsMs]);
    const submitTimes = this.samples.flatMap((sample) => sample.submitMs === undefined ? [] : [sample.submitMs]);
    const averageFrameMs = frameTimes.length
      ? frameTimes.reduce((total, value) => total + value, 0) / frameTimes.length
      : 0;
    const lowCount = Math.max(1, Math.ceil(frameTimes.length * 0.01));
    const slowest = [...frameTimes].sort((a, b) => b - a).slice(0, lowCount);
    const lowAverage = slowest.length ? slowest.reduce((total, value) => total + value, 0) / slowest.length : 0;

    return {
      frames: this.samples.length,
      averageFrameMs,
      p50Ms: percentile(frameTimes, 0.5),
      p95Ms: percentile(frameTimes, 0.95),
      p99Ms: percentile(frameTimes, 0.99),
      fps: averageFrameMs > 0 ? 1000 / averageFrameMs : 0,
      onePercentLowFps: lowAverage > 0 ? 1000 / lowAverage : 0,
      p95PhysicsMs: percentile(physicsTimes, 0.95),
      p95SubmitMs: percentile(submitTimes, 0.95),
      ...this.rendererStats,
    };
  }

  exportReport(metadata: { preset: string; view: string; resolution: string; devicePixelRatio: number }): string {
    return JSON.stringify({ ...this.snapshot(), ...metadata }, null, 2);
  }

  reset(): void {
    this.samples.length = 0;
    this.rendererStats = { drawCalls: 0, triangles: 0, geometries: 0, textures: 0 };
  }
}
