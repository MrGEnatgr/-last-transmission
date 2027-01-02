import { describe, expect, it } from 'vitest';
import { PerformanceMonitor } from './PerformanceMonitor.js';

describe('PerformanceMonitor', () => {
  it('computes frame-time percentiles and FPS from real samples', () => {
    const monitor = new PerformanceMonitor();
    for (const frameMs of [10, 20, 30, 40, 50]) monitor.recordFrame(frameMs);

    const snapshot = monitor.snapshot();
    expect(snapshot.frames).toBe(5);
    expect(snapshot.averageFrameMs).toBe(30);
    expect(snapshot.p50Ms).toBe(30);
    expect(snapshot.p95Ms).toBe(50);
    expect(snapshot.p99Ms).toBe(50);
    expect(snapshot.fps).toBeCloseTo(33.33, 1);
  });

  it('keeps only the configured rolling window', () => {
    const monitor = new PerformanceMonitor({ windowSize: 3 });
    for (const frameMs of [10, 20, 30, 40]) monitor.recordFrame(frameMs);

    const snapshot = monitor.snapshot();
    expect(snapshot.frames).toBe(3);
    expect(snapshot.averageFrameMs).toBe(30);
    expect(snapshot.p95Ms).toBe(40);
  });

  it('derives one-percent-low FPS from the slowest one percent of frames', () => {
    const monitor = new PerformanceMonitor();
    for (let index = 0; index < 99; index += 1) monitor.recordFrame(10);
    monitor.recordFrame(100);

    expect(monitor.snapshot().onePercentLowFps).toBe(10);
  });

  it('tracks optional CPU samples and renderer counters', () => {
    const monitor = new PerformanceMonitor();
    monitor.recordFrame(16, { physicsMs: 2, submitMs: 4 });
    monitor.setRendererStats({ drawCalls: 12, triangles: 345, geometries: 6, textures: 7 });

    const snapshot = monitor.snapshot();
    expect(snapshot.p95PhysicsMs).toBe(2);
    expect(snapshot.p95SubmitMs).toBe(4);
    expect(snapshot.drawCalls).toBe(12);
    expect(snapshot.triangles).toBe(345);
    expect(snapshot.geometries).toBe(6);
    expect(snapshot.textures).toBe(7);
  });

  it('resets all samples and exports a machine-readable report', () => {
    const monitor = new PerformanceMonitor();
    monitor.recordFrame(20, { physicsMs: 1, submitMs: 2 });
    const report = JSON.parse(monitor.exportReport({
      preset: 'medium',
      view: 'starting-view',
      resolution: '1920x1080',
      devicePixelRatio: 1,
    }));
    expect(report.preset).toBe('medium');
    expect(report.view).toBe('starting-view');
    expect(report.frames).toBe(1);

    monitor.reset();
    expect(monitor.snapshot().frames).toBe(0);
    expect(monitor.snapshot().fps).toBe(0);
    expect(monitor.snapshot().p95Ms).toBe(0);
  });
});
