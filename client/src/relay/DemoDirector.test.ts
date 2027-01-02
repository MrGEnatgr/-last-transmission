import { describe, expect, it } from 'vitest';
import { DemoDirector } from './DemoDirector.js';
import type { DemoSignals } from './DemoDirector.js';

const signals = (overrides: Partial<DemoSignals> = {}): DemoSignals => ({
  started: true,
  paused: false,
  workstation: false,
  phase: 'contact',
  power: 'normal',
  breakerOpen: false,
  circuitProgress: 0,
  fifthRevealed: false,
  finalDecision: 'undecided',
  selectedChannel: '02',
  transmissionCount: 0,
  providerMode: 'mock',
  providerLabel: 'MOCK ADAPTER — NOT STEP 5',
  ...overrides,
});

describe('DemoDirector', () => {
  it('does not advance merely because time elapsed', () => {
    const demo = new DemoDirector();
    demo.update(40, signals());
    expect(demo.snapshot().stepIndex).toBe(0);
    expect(demo.snapshot().title).toContain('ENTER');
  });

  it('advances through real seated, radio, breaker, restoration and ending actions', () => {
    const demo = new DemoDirector();
    expect(demo.update(0.1, signals({ workstation: true })).stepIndex).toBe(1);
    expect(demo.update(0.1, signals({ workstation: true, transmissionCount: 1 })).stepIndex).toBe(2);
    expect(demo.update(0.1, signals({ phase: 'blackout', power: 'blackout', breakerOpen: true })).stepIndex).toBe(3);
    expect(demo.update(0.1, signals({ phase: 'restored', power: 'restored', circuitProgress: 4 })).stepIndex).toBe(4);
    expect(demo.update(0.1, signals({ phase: 'complete', fifthRevealed: true, workstation: true, transmissionCount: 1 })).stepIndex).toBe(5);
    expect(demo.update(0.1, signals({ phase: 'complete', fifthRevealed: true, workstation: true, transmissionCount: 2, finalDecision: 'cut-carrier' })).stepIndex).toBe(6);
    expect(demo.snapshot().completed).toBe(true);
  });

  it('freezes while paused and resets cleanly', () => {
    const demo = new DemoDirector();
    demo.update(2, signals({ workstation: true }));
    const before = demo.snapshot();
    expect(demo.update(10, signals({ workstation: true, paused: true }))).toEqual(before);
    demo.reset();
    expect(demo.snapshot().stepIndex).toBe(0);
    expect(demo.snapshot().elapsedSeconds).toBe(0);
  });

  it('keeps required earlier steps when actions happen out of order', () => {
    const demo = new DemoDirector();
    const snapshot = demo.update(0.1, signals({ fifthRevealed: true, finalDecision: 'answer-vale', transmissionCount: 3 }));
    expect(snapshot.stepIndex).toBe(0);
    expect(snapshot.completed).toBe(false);
  });

  it('surfaces honest provider mode and label', () => {
    const mock = new DemoDirector().update(0.1, signals());
    expect(mock.providerMode).toBe('mock');
    expect(mock.providerLabel).toContain('NOT STEP 5');
    const live = new DemoDirector().update(0.1, signals({ providerMode: 'step5', providerLabel: 'STEP 5 // LIVE' }));
    expect(live.providerMode).toBe('step5');
    expect(live.providerLabel).toBe('STEP 5 // LIVE');
  });
});
