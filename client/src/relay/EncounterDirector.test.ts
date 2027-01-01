import { describe, expect, it } from 'vitest';
import { EncounterDirector } from './EncounterDirector.js';

function advance(director: EncounterDirector, seconds: number, x = 3, z = 2, atWorkstation = false): void {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) director.update(0.1, { x, z }, atWorkstation);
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
    expect(director.snapshot.power).toBe('failed');

    advance(director, 0.1, 3, 5);
    expect(director.snapshot.phase).toBe('separation');
    advance(director, 0.1, 10, 7);
    expect(director.snapshot.branch).toBe('continued');
    expect(director.restorePower()).toBe(true);
    expect(director.snapshot.shutterOpen).toBe(true);
    director.confirmRelaySync();

    advance(director, 0.1, 3, 2, true);
    expect(director.snapshot.phase).toBe('complete');
    expect(director.snapshot.fifthRevealed).toBe(true);
  });

  it('supports returning to the workstation before resetting the breaker', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.confirmPromise(false);
    advance(director, 4.6);
    advance(director, 0.1, 3, 5);
    advance(director, 0.1, 3, 2);

    expect(director.snapshot.branch).toBe('returned');
    expect(director.restorePower()).toBe(true);
    director.confirmRelaySync();
    advance(director, 0.1, 3, 2, true);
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

  it('does not reveal channel five before the server acknowledges restoration', () => {
    const director = new EncounterDirector();
    director.start();
    advance(director, 6.1);
    director.confirmPromise(false);
    advance(director, 4.6);
    expect(director.restorePower()).toBe(true);
    advance(director, 0.1, 3, 2, true);
    expect(director.snapshot.phase).toBe('restored');
    expect(director.snapshot.fifthRevealed).toBe(false);

    director.confirmRelaySync();
    advance(director, 0.1, 3, 2, true);
    expect(director.snapshot.phase).toBe('complete');
    expect(director.snapshot.fifthRevealed).toBe(true);
  });
});
