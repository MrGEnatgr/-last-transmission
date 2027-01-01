import { describe, expect, it } from 'vitest';
import type { AiResponse, ProviderInfo } from '../src/index.js';
import {
  advanceSimulation,
  applyResponse,
  createInitialState,
  replaySimulation,
  toPublicGameState,
} from '../src/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };

function evacuate(): AiResponse {
  return {
    dialogue: 'Copy. Moving to extraction.',
    emotion: 'relieved',
    intent: 'follow',
    action: { type: 'evacuate', target: 'emergency-shelter' },
    trustDelta: 1,
    stressDelta: -5,
    memory: 'Operator ordered evacuation.',
  };
}

describe('scenario progression', () => {
  it('advances through acts using time and station conditions', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    expect(state.act).toBe(1);

    state = advanceSimulation(state, 61);
    expect(state.act).toBe(2);
    expect(state.narrativeStage).toBe('conflict');

    state.flags.powerRestored = true;
    state = advanceSimulation(state, 1);
    expect(state.act).toBe(3);
    expect(state.narrativeStage).toBe('decision');

    state.rescueSecondsRemaining = 119;
    state = advanceSimulation(state, 1);
    expect(state.act).toBe(4);
    expect(state.narrativeStage).toBe('extraction');
  });

  it('brings the other survivor channels online over the opening minute', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    expect(state.survivors.ward.radioConnected).toBe(false);
    expect(state.survivors.park.radioConnected).toBe(false);
    expect(state.survivors.sokolov.radioConnected).toBe(false);

    const online = advanceSimulation(state, 91);
    expect(online.survivors.ward.radioConnected).toBe(true);
    expect(online.survivors.park.radioConnected).toBe(true);
    expect(online.survivors.sokolov.radioConnected).toBe(true);
  });

  it('builds an incident report from actual decisions and events', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.rescueSecondsRemaining = 130;
    for (const id of ['ward', 'mercer', 'park', 'sokolov'] as const) {
      state.survivors[id].location = 'emergency-shelter';
    }
    state = advanceSimulation(state, 20);
    for (const id of ['ward', 'mercer', 'park', 'sokolov'] as const) {
      state = applyResponse(state, id, 'Evacuate.', evacuate()).state;
    }

    expect(state.ending).toBe('successful');
    expect(state.report?.ending).toBe('successful');
    expect(state.report?.significantDecisions).toHaveLength(4);
    expect(state.report?.timeline.some((event) => event.type === 'ending')).toBe(true);
    expect(JSON.stringify(toPublicGameState(state))).not.toContain('privateFacts');
  });

  it('uses accelerated deterministic defaults in demo mode', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider, { demoMode: true });
    expect(state.demoMode).toBe(true);
    expect(state.simulationSpeed).toBeGreaterThan(1);
    expect(state.rescueSecondsRemaining).toBeLessThan(720);
    expect(state.seed).toBe(1998);
  });

  it('reaches partial and dead-air endings from actual rescue state', () => {
    let partial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    partial.rescueSecondsRemaining = 130;
    partial.survivors.ward.location = 'emergency-shelter';
    partial = advanceSimulation(partial, 20);
    partial = applyResponse(partial, 'ward', 'Evacuate.', evacuate()).state;
    partial.rescueSecondsRemaining = 0;
    partial = advanceSimulation(partial, 1);
    expect(partial.ending).toBe('partial');
    expect(partial.report?.ending).toBe('partial');

    let deadAir = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    deadAir.rescueSecondsRemaining = 0;
    deadAir = advanceSimulation(deadAir, 1);
    expect(deadAir.ending).toBe('dead-air');
    expect(deadAir.report?.ending).toBe('dead-air');
  });

  it('replays recorded inputs into the same deterministic outcome', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    let source = structuredClone(initial);
    source.rescueSecondsRemaining = 130;
    for (const id of ['ward', 'mercer', 'park', 'sokolov'] as const) {
      source.survivors[id].location = 'emergency-shelter';
    }
    source = advanceSimulation(source, 20);
    const replayBase = structuredClone(source);
    for (const id of ['ward', 'mercer', 'park', 'sokolov'] as const) {
      source = applyResponse(source, id, 'Evacuate.', evacuate()).state;
    }

    const replayed = replaySimulation(replayBase, source.replay);
    expect(replayed.ending).toBe(source.ending);
    expect(replayed.events.map((event) => event.text)).toEqual(source.events.map((event) => event.text));
    expect(replayed.survivors.ward.evacuated).toBe(true);
  });
});
