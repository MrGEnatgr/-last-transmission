import { describe, expect, it, vi } from 'vitest';
import { PausableTimers } from './PausableTimers.js';

describe('PausableTimers', () => {
  it('runs callbacks after active elapsed time', () => {
    const timers = new PausableTimers();
    const callback = vi.fn();
    timers.schedule('cue', 1, callback);
    timers.update(0.5, false);
    expect(callback).not.toHaveBeenCalled();
    timers.update(0.5, false);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('freezes remaining time while paused', () => {
    const timers = new PausableTimers();
    const callback = vi.fn();
    timers.schedule('cue', 1, callback);
    timers.update(0.25, false);
    timers.update(5, true);
    timers.update(0.75, false);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('replaces an existing timer with the same key', () => {
    const timers = new PausableTimers();
    const first = vi.fn();
    const second = vi.fn();
    timers.schedule('caption', 1, first);
    timers.schedule('caption', 2, second);
    timers.update(1, false);
    expect(first).not.toHaveBeenCalled();
    timers.update(1, false);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('clears all timers on reset', () => {
    const timers = new PausableTimers();
    const callback = vi.fn();
    timers.schedule('cue', 1, callback);
    timers.clear();
    timers.update(2, false);
    expect(callback).not.toHaveBeenCalled();
  });
});
