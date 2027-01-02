import { describe, expect, it } from 'vitest';
import { HorrorDirector } from './HorrorDirector.js';
import type { HorrorEncounterId, HorrorSignals } from './HorrorDirector.js';

const baseSignals = (overrides: Partial<HorrorSignals> = {}): HorrorSignals => ({
  act: 1,
  position: { x: -0.9, z: 2.3 },
  yaw: 0,
  seated: false,
  atWorkstation: true,
  awaySeconds: 0,
  darknessSeconds: 0,
  flashlight: false,
  electrical: 'normal',
  breakerOpen: false,
  doorVisible: false,
  windowVisible: false,
  chairVisible: false,
  criticalDialogue: false,
  radioReceiving: false,
  recentTransmissions: 0,
  ignoredSeconds: 0,
  trust: 50,
  stress: 20,
  hesitationSeconds: 0,
  repeatedChecks: 0,
  movement: 'still',
  inspectedObjects: [],
  priorTransmission: '',
  paused: false,
  ...overrides,
});

const eligibleThirdKnock = (overrides: Partial<HorrorSignals> = {}) => baseSignals({
  act: 2,
  awaySeconds: 8,
  darknessSeconds: 4,
  stress: 70,
  ...overrides,
});

describe('HorrorDirector', () => {
  it('is deterministic for the same seed and signal sequence', () => {
    const first = new HorrorDirector({ seed: 734, initialTension: 80 });
    const second = new HorrorDirector({ seed: 734, initialTension: 80 });
    const firstEvents: HorrorEncounterId[] = [];
    const secondEvents: HorrorEncounterId[] = [];

    for (let tick = 0; tick < 40; tick += 1) {
      firstEvents.push(...first.update(0.25, eligibleThirdKnock()).map((event) => event.id));
      secondEvents.push(...second.update(0.25, eligibleThirdKnock()).map((event) => event.id));
    }

    expect(firstEvents).toEqual(secondEvents);
    expect(first.snapshot().tension).toBe(second.snapshot().tension);
  });

  it('raises tension from isolation and darkness and lowers it at a powered workstation', () => {
    const director = new HorrorDirector({ initialTension: 20 });
    director.update(10, eligibleThirdKnock({ atWorkstation: false, darknessSeconds: 10 }));
    const raised = director.snapshot().tension;
    expect(raised).toBeGreaterThan(20);

    director.update(10, baseSignals({ atWorkstation: true, electrical: 'normal', trust: 80, stress: 10 }));
    expect(director.snapshot().tension).toBeLessThan(raised);
  });

  it('does not advance or fire while paused', () => {
    const director = new HorrorDirector({ initialTension: 90 });
    const before = director.snapshot();
    expect(director.update(5, eligibleThirdKnock({ paused: true }))).toEqual([]);
    expect(director.snapshot()).toEqual(before);
  });

  it('blocks ambient events during critical dialogue', () => {
    const director = new HorrorDirector({ initialTension: 95 });
    expect(director.update(1, eligibleThirdKnock({ criticalDialogue: true, radioReceiving: true }))).toEqual([]);
  });

  it('enforces cooldowns and per-session repetition limits', () => {
    const director = new HorrorDirector({ seed: 1, initialTension: 90 });
    const first = director.update(0.1, eligibleThirdKnock());
    expect(first).toHaveLength(1);
    expect(first[0].id).toBe('third-knock');

    expect(director.update(0.1, eligibleThirdKnock())).toEqual([]);
    expect(director.update(200, eligibleThirdKnock())).toEqual([]);
    expect(director.snapshot().counts['third-knock']).toBe(1);
  });

  it('requires spatial clearance and an unseen chair for the empty-chair encounter', () => {
    const visible = new HorrorDirector({ seed: 4, initialTension: 90 });
    expect(visible.update(0.1, eligibleThirdKnock({ chairVisible: true })).some((event) => event.id === 'empty-chair')).toBe(false);

    const clear = new HorrorDirector({ seed: 4, initialTension: 90 });
    const events = clear.update(0.1, eligibleThirdKnock({ act: 3, chairVisible: false, awaySeconds: 12 }));
    expect(events.some((event) => event.id === 'empty-chair')).toBe(true);
  });

  it('requires narrative and information prerequisites', () => {
    const director = new HorrorDirector({ seed: 8, initialTension: 95 });
    const events = director.update(0.1, baseSignals({ act: 2, priorTransmission: '', recentTransmissions: 0 }));
    expect(events.some((event) => ['impossible-reply', 'wrong-number', 'other-operator'].includes(event.id))).toBe(false);
  });

  it('allows the scripted do-not-turn-around interrupt during dialogue but no overlapping event', () => {
    const director = new HorrorDirector({ seed: 11, initialTension: 100 });
    const events = director.update(0.1, baseSignals({
      act: 6,
      criticalDialogue: true,
      radioReceiving: true,
      recentTransmissions: 5,
      stress: 100,
      darknessSeconds: 20,
    }));
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('do-not-turn-around');
    expect(director.update(0.1, baseSignals({ act: 6, criticalDialogue: true }))).toEqual([]);
  });

  it('supports interruption, recovery and reset', () => {
    const director = new HorrorDirector({ seed: 3, initialTension: 90 });
    const [event] = director.update(0.1, eligibleThirdKnock());
    expect(event).toBeDefined();
    expect(director.interrupt(event.id)).toBe(true);
    expect(director.snapshot().activeEncounter).toBeNull();
    expect(director.update(0.1, eligibleThirdKnock())).toEqual([]);

    director.reset();
    expect(director.snapshot().counts).toEqual({});
    expect(director.snapshot().tension).toBe(0);
  });

  it('restores encounter history and cooldown state from a snapshot', () => {
    const director = new HorrorDirector({ seed: 5, initialTension: 90 });
    director.update(0.1, eligibleThirdKnock());
    const restored = new HorrorDirector({ seed: 5 });
    restored.restore(director.snapshot());

    expect(restored.snapshot().counts).toEqual(director.snapshot().counts);
    expect(restored.update(0.1, eligibleThirdKnock())).toEqual([]);
  });
});
