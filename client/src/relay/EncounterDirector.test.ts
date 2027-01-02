import { describe, expect, it } from 'vitest';
import { EncounterDirector } from './EncounterDirector.js';
import { RELAY_LAYOUT } from './layout.js';

function advance(
  director: EncounterDirector,
  seconds: number,
  x = RELAY_LAYOUT.points.radio.x,
  z = RELAY_LAYOUT.points.radio.z,
  atWorkstation = false,
): void {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) director.update(0.1, { x, z }, atWorkstation);
}

function reachRestoredRelay(director: EncounterDirector, separate = false): void {
  director.start();
  advance(director, 6.1);
  director.confirmPromise(false);
  advance(director, 4.6);
  if (separate) advance(director, 0.1, RELAY_LAYOUT.points.airlock.x, RELAY_LAYOUT.points.airlock.z);
  expect(director.restorePower()).toBe(true);
  director.confirmRelaySync();
}

function reachFifthSignal(director: EncounterDirector, separate = false): void {
  reachRestoredRelay(director, separate);
  advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z, true);
}

describe('EncounterDirector', () => {
  it('records only an explicitly confirmed promise and completes the blackout loop', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    expect(director.snapshot.phase).toBe('promise');

    director.requestPromise();
    director.confirmPromise(true);
    expect(director.snapshot.promise).toBe('made');
    advance(director, 4.6);
    expect(director.snapshot.phase).toBe('blackout');
    expect(director.snapshot.power).toBe('blackout');

    advance(director, 0.1, RELAY_LAYOUT.points.airlock.x, RELAY_LAYOUT.points.airlock.z);
    expect(director.snapshot.phase).toBe('separation');
    advance(director, 0.1, RELAY_LAYOUT.points.breaker.x, RELAY_LAYOUT.points.breaker.z);
    expect(director.snapshot.branch).toBe('continued');
    expect(director.restorePower()).toBe(true);
    expect(director.snapshot.shutterOpen).toBe(true);
    director.confirmRelaySync();

    advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z, true);
    expect(director.snapshot.phase).toBe('complete');
    expect(director.snapshot.fifthRevealed).toBe(true);
  });

  it('derives the separation threshold between the breaker and airlock points', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.confirmPromise(false);
    advance(director, 4.6);
    const threshold = (RELAY_LAYOUT.points.breaker.z + RELAY_LAYOUT.points.airlock.z) / 2;

    advance(director, 0.1, RELAY_LAYOUT.points.airlock.x, threshold - 0.01);
    expect(director.snapshot.phase).toBe('blackout');
    advance(director, 0.1, RELAY_LAYOUT.points.airlock.x, threshold + 0.01);
    expect(director.snapshot.phase).toBe('separation');
  });

  it('supports returning to the workstation before resetting the breaker', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.confirmPromise(false);
    advance(director, 4.6);
    advance(director, 0.1, RELAY_LAYOUT.points.airlock.x, RELAY_LAYOUT.points.airlock.z);
    advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z);

    expect(director.snapshot.branch).toBe('returned');
    expect(director.restorePower()).toBe(true);
    director.confirmRelaySync();
    advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z, true);
    expect(director.snapshot.phase).toBe('complete');
  });

  it('does not block progression when a promise cannot be confirmed', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.requestPromise();
    advance(director, 8.1);

    expect(director.snapshot.promise).toBe('unconfirmed');
    expect(director.snapshot.phase).toBe('countdown');
    advance(director, 4.6);
    expect(director.snapshot.phase).toBe('blackout');
  });

  it('allows a readable promise window before declining automatically', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    advance(director, 30);
    expect(director.snapshot.phase).toBe('promise');
    expect(director.snapshot.promise).toBe('none');
    advance(director, 15.1);
    expect(director.snapshot.promise).toBe('declined');
    expect(director.snapshot.phase).toBe('countdown');
  });

  it('does not reveal channel five before the server acknowledges restoration', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.confirmPromise(false);
    advance(director, 4.6);
    expect(director.restorePower()).toBe(true);
    advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z, true);
    expect(director.snapshot.phase).toBe('restored');
    expect(director.snapshot.fifthRevealed).toBe(false);

    director.confirmRelaySync();
    advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z, true);
    expect(director.snapshot.phase).toBe('complete');
    expect(director.snapshot.fifthRevealed).toBe(true);
  });

  it('exposes a deterministic operator log only after the fifth signal is discovered', () => {
    const director = new EncounterDirector();
    director.start();
    expect(director.inspectOperatorLog()).toEqual([]);
    expect(director.snapshot.operatorLogInspected).toBe(false);

    reachRestoredRelay(director);
    advance(director, 0.1, RELAY_LAYOUT.points.radio.x, RELAY_LAYOUT.points.radio.z, true);
    const log = director.inspectOperatorLog();
    expect(log.map((entry) => entry.id)).toEqual(['01', '02', '03', '04']);
    expect(director.snapshot.operatorLogInspected).toBe(true);

    const events = director.drainEvents();
    expect(events.filter((event) => event.type === 'horror')).toEqual([
      { type: 'horror', source: 'operator-log' },
    ]);
    expect(events).toContainEqual({
      type: 'line',
      speaker: 'system',
      text: 'OPERATOR LOG // THE FINAL ENTRY IS DATED TOMORROW.',
    });

    expect(director.inspectOperatorLog()).toEqual(log);
    expect(director.drainEvents()).toEqual([]);

    const other = new EncounterDirector();
    reachFifthSignal(other);
    expect(other.inspectOperatorLog()).toEqual(log);
  });

  it('discovers the fifth signal only at the synced workstation and only emits the reveal once', () => {
    const director = new EncounterDirector();
    reachRestoredRelay(director);
    director.drainEvents();

    expect(director.discoverFifthSignal(false)).toBe(false);
    expect(director.snapshot.phase).toBe('restored');
    expect(director.discoverFifthSignal(true)).toBe(true);
    expect(director.snapshot.phase).toBe('complete');
    expect(director.snapshot.fifthRevealed).toBe(true);
    expect(director.drainEvents().map((event) => event.type)).toEqual([
      'fifth-channel',
      'line',
      'objective',
    ]);

    expect(director.discoverFifthSignal(false)).toBe(true);
    expect(director.drainEvents()).toEqual([]);
  });

  it.each([
    [
      'answer-vale',
      'Carrier 05 answered. Keep the relay open.',
      'You answered Vale after leaving the radio behind. Mercer is still on Channel 02. The carrier knows where you went.',
    ],
    [
      'cut-carrier',
      'Carrier 05 cut. Keep Mercer on Channel 02.',
      'You cut Carrier 05, but Mercer is still waiting for an answer. The station is silent. The radio is not.',
    ],
  ] as const)('commits the final %s outcome without allowing revision', (outcome, objective, line) => {
    const director = new EncounterDirector();
    expect(director.chooseFinalOutcome(outcome)).toBe(false);
    reachFifthSignal(director);
    director.drainEvents();

    expect(director.chooseFinalOutcome(outcome)).toBe(true);
    expect(director.snapshot.finalDecision).toBe(outcome);
    expect(director.snapshot.objective).toBe(objective);
    expect(director.drainEvents()).toEqual([
      { type: 'horror', source: 'decision' },
      { type: 'decision', outcome },
      { type: 'line', speaker: 'system', text: line },
      { type: 'objective', text: objective },
    ]);

    expect(director.chooseFinalOutcome(outcome === 'answer-vale' ? 'cut-carrier' : 'answer-vale')).toBe(false);
    expect(director.snapshot.finalDecision).toBe(outcome);
    expect(director.drainEvents()).toEqual([]);
  });

  it('adds authored horror without replacing the existing Mercer dialogue event', () => {
    const director = new EncounterDirector();
    reachFifthSignal(director, true);
    director.chooseFinalOutcome('answer-vale');

    expect(director.drainEvents()).toContainEqual({
      type: 'line',
      speaker: 'mercer',
      text: 'Control? Why did you leave the radio? I can still hear you breathing.',
    });
  });

  it('keeps default ending copy when no consequence was earned', () => {
    const director = new EncounterDirector();
    reachFifthSignal(director);
    director.clearConsequences();
    director.chooseFinalOutcome('answer-vale');

    expect(director.snapshot.endingTitle).toBe('THE STATION KEEPS LISTENING');
    expect(director.snapshot.endingText).toBe('You answered Vale. Mercer is still on the radio. The carrier never closes.');
  });

  it('uses entity contact and the operator log to vary the answer-vale epilogue', () => {
    const director = new EncounterDirector();
    reachFifthSignal(director);
    director.recordConsequence('entity-contact');
    director.inspectOperatorLog();
    director.chooseFinalOutcome('answer-vale');

    expect(director.snapshot.endingTitle).toBe('THE STATION REMEMBERS YOUR NAME');
    expect(director.snapshot.endingText).toContain('operator ID');
    expect(director.snapshot.consequences).toContain('other-operator');
  });

  it('uses contradictory evidence to vary the cut-carrier epilogue', () => {
    const director = new EncounterDirector();
    reachFifthSignal(director);
    director.recordConsequence('wrong-number-evidence');
    director.chooseFinalOutcome('cut-carrier');

    expect(director.snapshot.endingTitle).toBe('SILENCE WITH EVIDENCE');
    expect(director.snapshot.endingText).toContain('contradictory instructions');
  });

  it('records promise, branch and power consequences automatically', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.confirmPromise(true);
    advance(director, 4.6);
    advance(director, 0.1, RELAY_LAYOUT.points.airlock.x, RELAY_LAYOUT.points.airlock.z);
    advance(director, 0.1, RELAY_LAYOUT.points.breaker.x, RELAY_LAYOUT.points.breaker.z);
    director.restorePower();

    expect(director.snapshot.consequences).toEqual(expect.arrayContaining([
      'promise-kept',
      'continued',
      'power-restored',
    ]));
  });

  it('uses promise and branch consequences in the epilogue', () => {
    const kept = new EncounterDirector();
    reachFifthSignal(kept);
    kept.recordConsequence('promise-kept');
    kept.recordConsequence('returned');
    kept.chooseFinalOutcome('answer-vale');
    expect(kept.snapshot.endingTitle).toBe('THE PROMISE HOLDS');

    const abandoned = new EncounterDirector();
    reachFifthSignal(abandoned);
    abandoned.recordConsequence('promise-declined');
    abandoned.chooseFinalOutcome('cut-carrier');
    expect(abandoned.snapshot.endingTitle).toBe('SILENCE WITHOUT MERCER');
  });

  it('keeps both endings reachable after recording every consequence', () => {
    for (const outcome of ['answer-vale', 'cut-carrier'] as const) {
      const director = new EncounterDirector();
      reachFifthSignal(director, true);
      for (const consequence of ['entity-contact', 'other-operator', 'wrong-number-evidence', 'looked-behind', 'refused-look'] as const) {
        director.recordConsequence(consequence);
      }
      expect(director.chooseFinalOutcome(outcome)).toBe(true);
      expect(director.snapshot.finalDecision).toBe(outcome);
      expect(director.snapshot.endingText.length).toBeGreaterThan(20);
    }
  });
});
