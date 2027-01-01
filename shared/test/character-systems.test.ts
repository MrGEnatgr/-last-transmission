import { describe, expect, it } from 'vitest';
import type { AiResponse, ProviderInfo } from '../src/index.js';
import {
  addCharacterMemory,
  adjustRelationship,
  advanceSimulation,
  applyResponse,
  breakPromise,
  contradictMemory,
  createInitialState,
  getRelationship,
  recordRelationshipEvent,
  shareMemory,
  toPublicGameState,
} from '../src/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };

function reply(overrides: Partial<AiResponse> = {}): AiResponse {
  return {
    dialogue: 'Copy.',
    emotion: 'calm',
    intent: 'follow',
    action: { type: 'wait', target: null },
    trustDelta: 0,
    stressDelta: 0,
    memory: 'Operator made contact.',
    ...overrides,
  };
}

describe('M2 character foundations', () => {
  it('gives all four survivors independent objectives, motivations, and emotional state', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const living = ['ward', 'mercer', 'park', 'sokolov'] as const;

    expect(new Set(living.map((id) => state.survivors[id].objective)).size).toBe(4);
    expect(new Set(living.map((id) => state.survivors[id].motivation)).size).toBe(4);
    for (const id of living) {
      expect(state.survivors[id].age).toBeGreaterThan(0);
      expect(state.survivors[id].fear).toBeGreaterThanOrEqual(0);
      expect(state.survivors[id].fatigue).toBeGreaterThanOrEqual(0);
      expect(state.survivors[id].morale).toBeGreaterThanOrEqual(0);
      expect(state.survivors[id].riskTolerance).toBeGreaterThan(0);
    }
  });

  it('keeps private channel claims out of another survivor’s memory', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'ward', 'Ward approved the laboratory seal.', reply()).state;
    state = applyResponse(state, 'mercer', 'Go to the generator.', reply()).state;

    expect(state.survivors.ward.memoryEntries.some((memory) => memory.content.includes('Ward approved'))).toBe(true);
    expect(state.survivors.mercer.memoryEntries.some((memory) => memory.content.includes('Ward approved'))).toBe(false);
  });

  it('spreads knowledge only through a legitimate co-location encounter', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.ward.location = 'central-corridor';
    state.survivors.mercer.location = 'central-corridor';
    const memory = addCharacterMemory(state, 'ward', {
      kind: 'witnessed',
      source: 'witnessed',
      subject: 'laboratory-b',
      content: 'Ward saw the Laboratory B seal engage from the control panel.',
      confidence: 90,
      importance: 80,
      verified: true,
      contradicted: false,
      characters: ['ward'],
    });

    expect(shareMemory(state, 'ward', 'mercer', memory.id)).toBe(true);
    expect(state.survivors.mercer.memoryEntries.some((entry) => entry.content.includes('Laboratory B seal'))).toBe(true);

    state.survivors.mercer.location = 'storage';
    const second = addCharacterMemory(state, 'ward', {
      kind: 'fact',
      source: 'simulation',
      subject: 'generator',
      content: 'The generator is offline.',
      confidence: 100,
      importance: 70,
      verified: true,
      contradicted: false,
      characters: ['ward'],
    });
    expect(shareMemory(state, 'ward', 'mercer', second.id)).toBe(false);
  });

  it('records promises and changes trust when evidence contradicts a claim', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'mercer', 'I promise Ward approved the route. Trust me.', reply()).state;
    const promise = state.survivors.mercer.memoryEntries.find((memory) => memory.kind === 'promise');
    expect(promise).toBeDefined();

    const trustBefore = state.survivors.mercer.trust;
    contradictMemory(state, 'mercer', promise!.id, 'Ward explicitly denied authorizing the route.');
    expect(state.survivors.mercer.trust).toBeLessThan(trustBefore);
    expect(state.survivors.mercer.memoryEntries.find((memory) => memory.id === promise!.id)?.contradicted).toBe(true);
  });

  it('records suspected deception separately from facts and operator claims', () => {
    const state = applyResponse(
      createInitialState('11111111-1111-4111-8111-111111111111', provider),
      'ward',
      'Did you authorize the experiment?',
      reply({ intent: 'deceive', memory: 'Ward implied the experiment was formally approved.' }),
    ).state;

    expect(state.survivors.ward.memoryEntries).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'deception', verified: false, contradicted: false }),
    ]));
  });

  it('marks broken promises as contradicted and applies trust and morale consequences', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'mercer', 'I promise I will return with medical power.', reply()).state;
    const promise = state.survivors.mercer.memoryEntries.find((memory) => memory.kind === 'promise')!;
    const trustBefore = state.survivors.mercer.trust;
    const moraleBefore = state.survivors.mercer.morale;

    breakPromise(state, 'mercer', promise.id, 'Mercer returned without medical power after the reserve failed.');

    expect(state.survivors.mercer.memoryEntries.find((memory) => memory.id === promise.id)?.contradicted).toBe(true);
    expect(state.survivors.mercer.trust).toBeLessThan(trustBefore);
    expect(state.survivors.mercer.morale).toBeLessThan(moraleBefore);
  });

  it('fulfills power promises through live simulation actions', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'mercer', 'I promise I will restore power.', reply()).state;
    const promise = state.survivors.mercer.memoryEntries.find((memory) => memory.kind === 'promise')!;
    const trustBefore = state.survivors.mercer.trust;
    state.survivors.mercer.location = 'generator';
    state = applyResponse(state, 'mercer', 'Restore power.', reply({
      action: { type: 'restore_power', target: 'generator' },
    })).state;

    expect(state.survivors.mercer.memoryEntries.find((memory) => memory.id === promise.id)?.verified).toBe(true);
    expect(state.survivors.mercer.trust).toBeGreaterThan(trustBefore);
  });

  it('breaks unfulfilled promises when rescue ends', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'mercer', 'I promise I will get us out.', reply()).state;
    const promise = state.survivors.mercer.memoryEntries.find((memory) => memory.kind === 'promise')!;
    const trustBefore = state.survivors.mercer.trust;
    state.rescueSecondsRemaining = 1;
    state = advanceSimulation(state, 2);

    expect(state.survivors.mercer.memoryEntries.find((memory) => memory.id === promise.id)?.contradicted).toBe(true);
    expect(state.survivors.mercer.trust).toBeLessThan(trustBefore);
  });

  it('uses investigation evidence to contradict live deception', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'ward', 'Did you approve the experiment?', reply({
      intent: 'deceive',
      memory: 'Ward claimed the experiment was approved and safe.',
    })).state;
    const deception = state.survivors.ward.memoryEntries.find((memory) => memory.kind === 'deception')!;
    const trustBefore = state.survivors.ward.trust;
    state.survivors.ward.location = 'lab-a';
    state = applyResponse(state, 'ward', 'Investigate Laboratory B.', reply({
      action: { type: 'investigate', target: 'lab-b' },
    })).state;

    expect(state.survivors.ward.memoryEntries.find((memory) => memory.id === deception.id)?.contradicted).toBe(true);
    expect(state.survivors.ward.trust).toBeLessThan(trustBefore);
  });

  it('keeps relationships asymmetric and bounded', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    expect(getRelationship(state, 'mercer', 'park')).not.toBe(getRelationship(state, 'park', 'mercer'));

    adjustRelationship(state, 'mercer', 'park', 10);
    expect(getRelationship(state, 'mercer', 'park')).toBeGreaterThan(getRelationship(state, 'park', 'mercer'));
    adjustRelationship(state, 'mercer', 'park', 1000);
    expect(getRelationship(state, 'mercer', 'park')).toBe(100);
  });

  it('records relationship events and their emotional memory', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const before = getRelationship(state, 'mercer', 'park');
    recordRelationshipEvent(state, 'mercer', 'park', 'protected', 'Naomi pulled Mercer clear of the falling cable.');

    expect(getRelationship(state, 'mercer', 'park')).toBeGreaterThan(before);
    expect(state.survivors.mercer.memoryEntries.some((memory) => memory.kind === 'emotional' && memory.content.includes('Naomi'))).toBe(true);
  });

  it('bounds structured memory and redacts internal state from the public DTO', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    for (let index = 0; index < 60; index += 1) {
      addCharacterMemory(state, 'mercer', {
        kind: 'fact',
        source: 'simulation',
        subject: 'test',
        content: `Memory ${index}`,
        confidence: 100,
        importance: 10,
        verified: true,
        contradicted: false,
        characters: ['mercer'],
      });
    }
    expect(state.survivors.mercer.memoryEntries.length).toBeLessThanOrEqual(40);

    const publicState = toPublicGameState(state);
    const serialized = JSON.stringify(publicState);
    expect(serialized).not.toContain('privateFacts');
    expect(serialized).not.toContain('memoryEntries');
    expect(serialized).not.toContain('relationships');
    expect(serialized).not.toContain('riskTolerance');
    expect(publicState.survivors.mercer.objective).toBe(state.survivors.mercer.objective);
    expect(publicState.survivors.mercer.activity).toBeDefined();
    expect(publicState.survivors.mercer.condition).toBeDefined();
  });
});
