import { describe, expect, it } from 'vitest';
import { HorrorSignalTracker, horrorActForPhase, isDirectionVisible } from './HorrorSignalTracker.js';
import type { EncounterPhase } from './EncounterDirector.js';

const input = (overrides = {}) => ({
  phase: 'contact' as EncounterPhase,
  position: { x: -0.9, z: 2.3 },
  yaw: 0,
  seated: false,
  atWorkstation: true,
  speed: 0,
  flashlight: false,
  electrical: 'normal' as const,
  breakerOpen: false,
  doorVisible: false,
  windowVisible: false,
  chairVisible: false,
  criticalDialogue: false,
  radioReceiving: false,
  trust: 50,
  stress: 20,
  priorTransmission: '',
  paused: false,
  ...overrides,
});

describe('HorrorSignalTracker', () => {
  it('maps the existing encounter phases into six narrative acts', () => {
    expect(horrorActForPhase('idle')).toBe(1);
    expect(horrorActForPhase('contact')).toBe(1);
    expect(horrorActForPhase('unstable')).toBe(2);
    expect(horrorActForPhase('blackout')).toBe(2);
    expect(horrorActForPhase('separation')).toBe(3);
    expect(horrorActForPhase('restored')).toBe(4);
    expect(horrorActForPhase('complete')).toBe(5);
  });

  it('accumulates isolation and darkness and releases them at safety', () => {
    const tracker = new HorrorSignalTracker();
    tracker.update(5, input({ atWorkstation: false, electrical: 'blackout' }));
    let signals = tracker.snapshot(input());
    expect(signals.awaySeconds).toBe(5);
    expect(signals.darknessSeconds).toBe(5);

    tracker.update(5, input({ atWorkstation: true, electrical: 'normal', flashlight: true }));
    signals = tracker.snapshot(input({ atWorkstation: true, electrical: 'normal', flashlight: true }));
    expect(signals.awaySeconds).toBe(0);
    expect(signals.darknessSeconds).toBe(0);
  });

  it('tracks ignored transmissions and resets on a real transmission', () => {
    const tracker = new HorrorSignalTracker();
    tracker.update(20, input());
    expect(tracker.snapshot(input()).ignoredSeconds).toBe(20);
    tracker.markTransmission();
    expect(tracker.snapshot(input()).ignoredSeconds).toBe(0);
  });

  it('counts repeated inspection of the same object without unbounded growth', () => {
    const tracker = new HorrorSignalTracker();
    tracker.markInspected('breaker');
    tracker.markInspected('breaker');
    tracker.markInspected('breaker');
    const signals = tracker.snapshot(input());
    expect(signals.repeatedChecks).toBe(2);
    expect(signals.inspectedObjects).toEqual(['breaker']);
  });

  it('does not advance while paused and resets cleanly', () => {
    const tracker = new HorrorSignalTracker();
    tracker.update(5, input({ atWorkstation: false, paused: true }));
    expect(tracker.snapshot(input({ paused: true })).awaySeconds).toBe(0);
    tracker.update(5, input({ atWorkstation: false }));
    tracker.reset();
    expect(tracker.snapshot(input()).awaySeconds).toBe(0);
    expect(tracker.snapshot(input()).inspectedObjects).toEqual([]);
  });
});

describe('isDirectionVisible', () => {
  it('uses camera-relative direction rather than world position alone', () => {
    expect(isDirectionVisible({ x: 0, z: 2 }, { x: 0, z: 0 }, 0)).toBe(true);
    expect(isDirectionVisible({ x: 0, z: 2 }, { x: 0, z: 0 }, Math.PI)).toBe(false);
  });
});
