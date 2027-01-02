import { describe, expect, it } from 'vitest';
import { HorrorEncounterRuntime } from './HorrorEncounterRuntime.js';
import type { HorrorEncounterEvent, HorrorSignals } from './HorrorDirector.js';

const event = (id: HorrorEncounterEvent['id'], variation = 0): HorrorEncounterEvent => ({
  type: 'horror-encounter', id, category: id === 'do-not-turn-around' || id === 'powerless-radio' ? 'major' : 'psychological', variation, tension: 90,
});

const signals = (overrides: Partial<HorrorSignals> = {}): HorrorSignals => ({
  act: 4,
  position: { x: -0.9, z: 2.3 },
  yaw: 0,
  seated: true,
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
  recentTransmissions: 3,
  ignoredSeconds: 0,
  trust: 60,
  stress: 70,
  hesitationSeconds: 0,
  repeatedChecks: 0,
  movement: 'still',
  inspectedObjects: [],
  priorTransmission: 'Mercer, keep this channel open.',
  paused: false,
  ...overrides,
});

describe('HorrorEncounterRuntime', () => {
  it('stages two airlock knocks and a closer third knock without moving the camera', () => {
    const runtime = new HorrorEncounterRuntime();
    const initial = runtime.start(event('third-knock'), signals());
    expect(initial.filter((cue) => cue.type === 'sound').map((cue) => cue.effect)).toEqual(['knock', 'knock']);
    expect(initial.some((cue) => cue.type === 'camera')).toBe(false);

    runtime.update(4.9, signals());
    expect(runtime.update(0.2, signals()).some((cue) => cue.type === 'sound' && cue.effect === 'knock')).toBe(true);
  });

  it('freezes timelines while paused and clears them on interruption', () => {
    const runtime = new HorrorEncounterRuntime();
    runtime.start(event('window'), signals());
    expect(runtime.update(5, signals({ paused: true }))).toEqual([]);
    expect(runtime.interrupt()).toBe(true);
    expect(runtime.update(10, signals())).toEqual([]);
    expect(runtime.snapshot().active).toBeNull();
  });

  it('expires an ignored do-not-turn-around choice without carrying it into another encounter', () => {
    const runtime = new HorrorEncounterRuntime();
    runtime.start(event('do-not-turn-around'), signals({ criticalDialogue: true, radioReceiving: true }));
    const expired = runtime.update(12.1, signals({ criticalDialogue: true, radioReceiving: true }));
    expect(expired).toContainEqual({ type: 'outcome', outcome: 'refused' });
    expect(runtime.snapshot().outcome).toBe('refused');
  });

  it('stops breathing-channel texture while transmitting and resumes on release', () => {
    const runtime = new HorrorEncounterRuntime();
    runtime.start(event('breathing-channel'), signals());
    const held = runtime.update(2.6, signals({ radioReceiving: true }));
    expect(held.some((cue) => cue.type === 'sound' && cue.effect === 'breathing-channel')).toBe(false);
    const released = runtime.update(2.7, signals({ radioReceiving: false }));
    expect(released.some((cue) => cue.type === 'sound' && cue.effect === 'breathing-channel')).toBe(true);
  });

  it('builds the impossible reply only from the actual prior session transcript', () => {
    const runtime = new HorrorEncounterRuntime();
    const cues = runtime.start(event('impossible-reply'), signals({ priorTransmission: 'Mercer, keep this channel open.' }));
    const line = cues.find((cue) => cue.type === 'line' && cue.speaker === 'entity');
    if (line?.type !== 'line') throw new Error('Expected an entity line cue.');
    expect(line?.text).toContain('keep this channel open');
    expect(line?.text).not.toContain('Mercer,');
  });

  it('provides distinct look/refuse outcomes without death', () => {
    const runtime = new HorrorEncounterRuntime();
    const initial = runtime.start(event('do-not-turn-around'), signals({ criticalDialogue: true, radioReceiving: true }));
    expect(initial.some((cue) => cue.type === 'choice')).toBe(true);
    const looked = runtime.choose('look');
    expect(looked.some((cue) => cue.type === 'outcome' && cue.outcome === 'looked')).toBe(true);
    expect(looked.some((cue) => cue.type === 'line' && /behind/i.test(cue.text))).toBe(true);

    const other = new HorrorEncounterRuntime();
    other.start(event('do-not-turn-around'), signals({ criticalDialogue: true, radioReceiving: true }));
    const refused = other.choose('refuse');
    expect(refused.some((cue) => cue.type === 'outcome' && cue.outcome === 'refused')).toBe(true);
    expect(runtime.snapshot().outcome).toBe('looked');
  });

  it('emits a spatial window presence and a powerless-radio exception without changing power', () => {
    const window = new HorrorEncounterRuntime();
    expect(window.update(4.2, signals()).some((cue) => cue.type === 'visual' && cue.effect === 'window-presence')).toBe(false);
    window.start(event('window'), signals());
    expect(window.update(4.2, signals()).some((cue) => cue.type === 'visual' && cue.effect === 'window-presence')).toBe(true);

    const radio = new HorrorEncounterRuntime();
    radio.start(event('powerless-radio'), signals({ electrical: 'blackout' }));
    const cues = radio.update(3.2, signals({ electrical: 'blackout' }));
    expect(cues.some((cue) => cue.type === 'line' && cue.speaker === 'entity')).toBe(true);
    expect(radio.snapshot().active).toBe('powerless-radio');
  });

  it('moves the chair only through a subtle visual and sound cue', () => {
    const runtime = new HorrorEncounterRuntime();
    const cues = runtime.start(event('empty-chair'), signals({ seated: false, chairVisible: false }));
    expect(cues).toContainEqual({ type: 'sound', effect: 'chair', position: { x: -0.9, y: 0.5, z: 1.57 } });
    expect(cues).toContainEqual({ type: 'visual', effect: 'chair-shift', duration: 4 });
  });

  it('stages breaker footsteps from a plausible interior position', () => {
    const runtime = new HorrorEncounterRuntime();
    const initial = runtime.start(event('breaker'), signals({ breakerOpen: true }));
    expect(initial).toContainEqual({ type: 'sound', effect: 'footsteps-behind', occlusion: 0.35, key: 'breaker-step-1' });
    const followUp = runtime.update(2.5, signals({ breakerOpen: true }));
    expect(followUp).toContainEqual({ type: 'sound', effect: 'footsteps-behind', occlusion: 0.5, key: 'breaker-step-2' });
  });

  it('gives attentive players contradictory evidence in the wrong-number encounter', () => {
    const runtime = new HorrorEncounterRuntime();
    const initial = runtime.start(event('wrong-number'), signals());
    expect(initial).toContainEqual({ type: 'line', speaker: 'ward', text: 'I have instructions from the operator. They say to leave the reserve breaker alone.' });
    const contradiction = runtime.update(5.1, signals());
    expect(contradiction).toContainEqual({ type: 'line', speaker: 'park', text: 'That is not what came through. The operator told me to check the reserve, not abandon it.' });
  });

  it('connects the other-operator log to Adrian Vale without a full explanation', () => {
    const runtime = new HorrorEncounterRuntime();
    const initial = runtime.start(event('other-operator'), signals({ inspectedObjects: ['logbook'] }));
    expect(initial).toContainEqual({ type: 'visual', effect: 'log-entry', duration: 8 });
    const reply = runtime.update(5.1, signals({ inspectedObjects: ['logbook'] }));
    expect(reply).toContainEqual({ type: 'line', speaker: 'sokolov', text: 'Adrian Vale used that signature. Before you arrived. Do not ask me how I know.' });
  });

  it('resets all encounter state', () => {
    const runtime = new HorrorEncounterRuntime();
    runtime.start(event('third-knock'), signals());
    runtime.update(1, signals());
    runtime.reset();
    expect(runtime.snapshot().active).toBeNull();
    expect(runtime.snapshot().elapsed).toBe(0);
  });
});
