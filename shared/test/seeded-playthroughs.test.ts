import { describe, expect, it } from 'vitest';
import {
  TRAVEL_SECONDS,
  advanceSimulation,
  applyResponse,
  createInitialState,
  getAdjacentRooms,
} from '../src/index.js';
import type { AiResponse, GameAction, GameState, ProviderInfo, RoomId, SurvivorId } from '../src/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' };
const survivorIds: SurvivorId[] = ['ward', 'mercer', 'park', 'sokolov'];
const sessionId = '11111111-1111-4111-8111-111111111111';

type Strategy = 'successful' | 'partial' | 'dead-air';

function response(action: GameAction): AiResponse {
  return {
    dialogue: `Copy. Executing ${action.type}.`,
    emotion: 'calm',
    intent: 'follow',
    action,
    trustDelta: 0,
    stressDelta: 0,
    memory: `Deterministic test agent executed ${action.type}.`,
  };
}

function nextRoomToward(state: GameState, survivorId: SurvivorId, target: RoomId): RoomId | null {
  const survivor = state.survivors[survivorId];
  if (!survivor.location) return null;
  const queue: RoomId[] = [survivor.location];
  const previous = new Map<RoomId, RoomId | null>([[survivor.location, null]]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    if (current === target) break;
    for (const adjacent of getAdjacentRooms(current)) {
      if (previous.has(adjacent)) continue;
      if (adjacent === 'lab-b' && state.doors['lab-b-seal'].locked) continue;
      previous.set(adjacent, current);
      queue.push(adjacent);
    }
  }
  if (!previous.has(target)) return null;
  let step = target;
  while (previous.get(step) && previous.get(step) !== survivor.location) {
    step = previous.get(step)!;
  }
  return step;
}

function routeToShelter(state: GameState, survivorId: SurvivorId): GameState {
  for (let step = 0; step < 20; step += 1) {
    const survivor = state.survivors[survivorId];
    if (survivor.location === 'emergency-shelter' && !survivor.movement) return state;
    if (survivor.movement) {
      state = advanceSimulation(state, Math.max(1, Math.ceil(survivor.movement.remainingSeconds)));
      continue;
    }
    const next = nextRoomToward(state, survivorId, 'emergency-shelter');
    if (!next) throw new Error(`No route to shelter for ${survivorId}.`);
    const applied = applyResponse(
      state,
      survivorId,
      'Move to the emergency shelter.',
      response({ type: 'move', target: next }),
    );
    if (!applied.actionResult.accepted) throw new Error(applied.actionResult.reason);
    state = advanceSimulation(applied.state, TRAVEL_SECONDS);
  }
  throw new Error(`Shelter route did not converge for ${survivorId}.`);
}

function advanceUntil(
  state: GameState,
  predicate: (candidate: GameState) => boolean,
  maximumSeconds = 720,
): GameState {
  let remaining = maximumSeconds;
  while (!predicate(state) && !state.ending && remaining > 0) {
    const step = Math.min(30, remaining);
    state = advanceSimulation(state, step);
    remaining -= step;
  }
  return state;
}

function evacuate(state: GameState, survivorId: SurvivorId): GameState {
  const applied = applyResponse(
    state,
    survivorId,
    'Evacuate.',
    response({ type: 'evacuate', target: 'emergency-shelter' }),
  );
  if (!applied.actionResult.accepted) throw new Error(applied.actionResult.reason);
  return applied.state;
}

function runStrategy(seed: number, strategy: Strategy): GameState {
  let state = createInitialState(sessionId, provider, { seed });
  if (strategy === 'dead-air') {
    return advanceUntil(state, (candidate) => candidate.ending !== null);
  }

  const evacuating = strategy === 'successful' ? survivorIds : (['ward'] as SurvivorId[]);
  for (const survivorId of evacuating) state = routeToShelter(state, survivorId);
  state = advanceUntil(state, (candidate) => candidate.extractionOpen);
  if (!state.extractionOpen) throw new Error(`Extraction did not open for seed ${seed}.`);
  for (const survivorId of evacuating) state = evacuate(state, survivorId);
  if (strategy === 'partial') {
    state = advanceUntil(state, (candidate) => candidate.ending !== null);
  }
  return state;
}

function outcomeSnapshot(state: GameState) {
  return {
    ending: state.ending,
    rescueSecondsRemaining: state.rescueSecondsRemaining,
    rngState: state.rngState,
    events: state.events.map((event) => event.text),
    survivors: Object.fromEntries(survivorIds.map((id) => [id, {
      location: state.survivors[id].location,
      status: state.survivors[id].status,
      evacuated: state.survivors[id].evacuated,
    }])),
    reportSummary: state.report?.summary,
  };
}

describe('M2 seeded playthroughs', () => {
  it('completes 100 seeded simulations across all endings without softlocks', () => {
    const counts: Record<Strategy, number> = { successful: 0, partial: 0, 'dead-air': 0 };
    const strategies: Strategy[] = ['successful', 'partial', 'dead-air'];

    for (let seed = 1; seed <= 100; seed += 1) {
      const strategy = strategies[(seed - 1) % strategies.length];
      const state = runStrategy(seed, strategy);
      counts[strategy] += 1;

      expect(state.ending, `seed ${seed} / ${strategy}`).toBe(strategy);
      expect(state.report?.ending, `seed ${seed} report`).toBe(strategy);
      expect(state.events.at(-1)?.type, `seed ${seed} ending event`).toBe('ending');
      expect(state.replay.length).toBeLessThanOrEqual(100);
      expect(state.events.length).toBeLessThanOrEqual(200);
      expect(Number.isFinite(state.stationTemperature)).toBe(true);
      expect(Number.isFinite(state.emergencyPower)).toBe(true);
      for (const survivorId of survivorIds) {
        const survivor = state.survivors[survivorId];
        expect(survivor.memoryEntries.length).toBeLessThanOrEqual(40);
        expect(survivor.movement).toBeNull();
        expect(Number.isFinite(survivor.health)).toBe(true);
        expect(Number.isFinite(survivor.stress)).toBe(true);
        expect(Number.isFinite(survivor.fear)).toBe(true);
        expect(Number.isFinite(survivor.fatigue)).toBe(true);
        expect(Number.isFinite(survivor.morale)).toBe(true);
      }
    }

    expect(counts).toEqual({ successful: 34, partial: 33, 'dead-air': 33 });
  });

  it('reproduces identical outcomes when a seed and strategy are replayed', () => {
    const strategies: Strategy[] = ['successful', 'partial', 'dead-air'];
    for (let seed = 1; seed <= 12; seed += 1) {
      const strategy = strategies[(seed - 1) % strategies.length];
      expect(outcomeSnapshot(runStrategy(seed, strategy))).toEqual(
        outcomeSnapshot(runStrategy(seed, strategy)),
      );
    }
  });
});
