import type {
  ActionResult,
  AiResponse,
  GameAction,
  GameState,
  IncidentReport,
  ProviderInfo,
  PowerSystem,
  ReplayEntry,
  RoomId,
  SurvivorId,
  Transmission,
} from '../types.js';
import { CHARACTER_DEFINITIONS, createSurvivorState } from './characters.js';
import {
  addCharacterMemory,
  breakPromise,
  contradictMemory,
  markPromiseKept,
  recordOperatorCommunication,
  recordRelationshipEvent,
  shareMemory,
} from './characterSystems.js';
import { createRoomStates, getAdjacentRooms, getRoomDefinition, isRoomId } from './facility.js';

export const TRAVEL_SECONDS = 6;
export const MAX_MEMORIES = 12;
export const MAX_LOG_ENTRIES = 80;
export const MAX_EVENTS = 200;

const POWER_SYSTEMS: PowerSystem[] = ['heating', 'medical', 'security', 'communications'];

export interface InitialStateOptions {
  seed?: number;
  simulationSpeed?: number;
  demoMode?: boolean;
  rescueSeconds?: number;
  relayEncounter?: boolean;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function moveToward(value: number, target: number, amount: number): number {
  if (value < target) return Math.min(target, value + amount);
  return Math.max(target, value - amount);
}

function appendTransmission(
  state: GameState,
  transmission: Omit<Transmission, 'id' | 'timestamp'>,
): void {
  state.transmissionSequence += 1;
  state.log.push({
    ...transmission,
    id: `tx-${state.transmissionSequence}`,
    timestamp: state.startedAt + state.elapsedSeconds * 1000,
  });
  state.log = state.log.slice(-MAX_LOG_ENTRIES);
}

export function recordEvent(
  state: GameState,
  type: string,
  text: string,
  characters: SurvivorId[] = [],
): void {
  state.eventSequence += 1;
  state.events.push({
    id: `event-${state.eventSequence}`,
    timestamp: state.startedAt + state.elapsedSeconds * 1000,
    type,
    text,
    characters,
  });
  state.events = state.events.slice(-MAX_EVENTS);
}

function activePowerCount(state: GameState): number {
  return Object.values(state.powerAllocation).filter(Boolean).length;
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

function startMovement(state: GameState, survivorId: SurvivorId, target: RoomId): boolean {
  const survivor = state.survivors[survivorId];
  if (!survivor.location || survivor.movement || survivor.location === target) return false;
  if (!getAdjacentRooms(survivor.location).includes(target)) return false;
  survivor.movement = {
    from: survivor.location,
    to: target,
    path: [survivor.location, target],
    remainingSeconds: TRAVEL_SECONDS,
    totalSeconds: TRAVEL_SECONDS,
  };
  survivor.activity = 'moving';
  return true;
}

export function createInitialState(
  sessionId: string,
  provider: ProviderInfo,
  options: InitialStateOptions = {},
): GameState {
  const startedAt = Date.now();
  const demoMode = options.demoMode ?? false;
  const state: GameState = {
    sessionId,
    startedAt,
    elapsedSeconds: 0,
    transmissionSequence: 0,
    memorySequence: 0,
    eventSequence: 0,
    seed: options.seed ?? 1998,
    rngState: options.seed ?? 1998,
    simulationSpeed: options.simulationSpeed ?? (demoMode ? 8 : 1),
    simulationRemainder: 0,
    demoMode,
    relayEncounter: options.relayEncounter ?? false,
    emergencyPower: 68,
    generatorOnline: false,
    generatorCapacity: 2,
    powerAllocation: { heating: false, medical: false, security: true, communications: true },
    stationTemperature: demoMode ? -28 : -18,
    rooms: createRoomStates(),
    survivors: Object.fromEntries(
      Object.values(CHARACTER_DEFINITIONS).map((definition) => [definition.id, createSurvivorState(definition)]),
    ) as GameState['survivors'],
    doors: {
      'lab-b-seal': { id: 'lab-b-seal', locked: true, open: false },
    },
    flags: {
      firstContact: false,
      fifthSignal: false,
      powerRestored: false,
      valeAnswered: false,
      wardContact: false,
      parkContact: false,
      sokolovContact: false,
      generatorUpgraded: false,
      extractionStarted: false,
    },
    narrativeStage: 'opening',
    act: 1,
    rescueSecondsRemaining: options.rescueSeconds ?? (demoMode ? 240 : 720),
    nextAutonomousAt: 15,
    nextEncounterAt: 20,
    extractionOpen: false,
    extractionRoom: 'emergency-shelter',
    ending: null,
    report: null,
    events: [],
    replay: [],
    usage: {
      requests: 0,
      fallbacks: 0,
      failures: 0,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostCny: 0,
      costConfigured: false,
      totalLatencyMs: 0,
      lastLatencyMs: 0,
      audioRequests: 0,
      audioFallbacks: 0,
      audioAsrFallbacks: 0,
      audioTtsFallbacks: 0,
      audioFailures: 0,
      audioLatencyMs: 0,
      audioEstimatedCostCny: 0,
    },
    log: [],
    provider,
  };

  state.survivors.ward.radioConnected = false;
  state.survivors.park.radioConnected = false;
  state.survivors.sokolov.radioConnected = false;

  appendTransmission(state, {
    channelId: '02',
    speaker: 'system',
    survivorId: null,
    text: 'VESPER RESEARCH STATION // EMERGENCY COMMUNICATIONS NETWORK',
    emotion: null,
    intent: null,
  });
  appendTransmission(state, {
    channelId: '02',
    speaker: 'system',
    survivorId: null,
    text: '17 JUL 1998 // CONNECTION INTERRUPTED',
    emotion: null,
    intent: null,
  });
  appendTransmission(state, {
    channelId: '02',
    speaker: 'survivor',
    survivorId: 'mercer',
    text: "Control? This is Mercer. If anyone's receiving this, please answer.",
    emotion: 'afraid',
    intent: 'request_clarification',
  });

  return state;
}

export function validateAction(state: GameState, survivorId: SurvivorId, action: GameAction): ActionResult {
  if (state.ending) {
    return { accepted: false, reason: 'Incident is already complete.', action };
  }
  const survivor = state.survivors[survivorId];
  if (!survivor) {
    return { accepted: false, reason: 'Unknown survivor.', action };
  }

  if (survivorId === 'vale') {
    return action.type === 'wait'
      ? { accepted: true, reason: 'Signal holds.', action }
      : { accepted: false, reason: 'No physical presence is registered for this signal.', action };
  }

  if (survivor.status !== 'alive') {
    return { accepted: false, reason: 'No viable survivor signal.', action };
  }

  if (action.type === 'wait') {
    return { accepted: true, reason: 'Survivor holds position.', action };
  }

  if (survivor.movement) {
    return { accepted: false, reason: 'Survivor is already moving.', action };
  }

  if (action.type === 'move') {
    const target = action.target;
    if (!target || !isRoomId(target)) {
      return { accepted: false, reason: 'Unknown destination.', action };
    }
    if (!survivor.location) {
      return { accepted: false, reason: 'Survivor location is unknown.', action };
    }
    if (survivor.location === target) {
      return { accepted: false, reason: 'Survivor is already in that room.', action };
    }
    if (!getAdjacentRooms(survivor.location).includes(target)) {
      return { accepted: false, reason: 'Destination is not connected to the current room.', action };
    }
    if (target === 'lab-b' && state.doors['lab-b-seal'].locked) {
      return { accepted: false, reason: 'Laboratory B is sealed.', action };
    }
    if (state.rooms[target].hazard === 'sealed') {
      return { accepted: false, reason: 'Destination is sealed.', action };
    }
    return { accepted: true, reason: 'Route is clear.', action };
  }

  if (action.type === 'restore_power') {
    if (action.target !== 'generator') {
      return { accepted: false, reason: 'Invalid power target.', action };
    }
    if (survivor.location !== 'generator') {
      return { accepted: false, reason: 'Survivor must reach the generator room first.', action };
    }
    if (state.generatorOnline) {
      return { accepted: false, reason: 'Generator is already online.', action };
    }
    return { accepted: true, reason: 'Generator restart authorized.', action };
  }

  if (action.type === 'open_door') {
    if (action.target !== 'lab-b-seal') {
      return { accepted: false, reason: 'Unknown door control.', action };
    }
    if (!state.generatorOnline) {
      return { accepted: false, reason: 'Door control has no power.', action };
    }
    return { accepted: true, reason: 'Door control authorized.', action };
  }

  if (action.type === 'investigate') {
    if (!action.target || !isRoomId(action.target)) {
      return { accepted: false, reason: 'Unknown investigation target.', action };
    }
    if (!survivor.location || (action.target !== survivor.location && !getAdjacentRooms(survivor.location).includes(action.target))) {
      return { accepted: false, reason: 'Target is not reachable.', action };
    }
    return { accepted: true, reason: 'Investigation authorized.', action };
  }

  if (action.type === 'allocate_power') {
    if (!action.target || !POWER_SYSTEMS.includes(action.target as PowerSystem)) {
      return { accepted: false, reason: 'Unknown power system.', action };
    }
    if (survivor.location !== 'generator') {
      return { accepted: false, reason: 'Power allocation must be changed from the generator room.', action };
    }
    const system = action.target as PowerSystem;
    if (!state.powerAllocation[system] && activePowerCount(state) >= state.generatorCapacity) {
      return { accepted: false, reason: 'Emergency power cannot support another system.', action };
    }
    return { accepted: true, reason: `Power allocation for ${system} authorized.`, action };
  }

  if (action.type === 'upgrade_generator') {
    if (action.target !== 'generator' || survivor.location !== 'generator') {
      return { accepted: false, reason: 'Generator upgrade must be performed in the generator room.', action };
    }
    if (!state.generatorOnline) {
      return { accepted: false, reason: 'Generator must be online before upgrade.', action };
    }
    if (state.generatorCapacity >= 4) {
      return { accepted: false, reason: 'Generator capacity is already maximum.', action };
    }
    return { accepted: true, reason: 'Generator capacity upgrade authorized.', action };
  }

  if (action.type === 'treat') {
    if (!state.powerAllocation.medical) {
      return { accepted: false, reason: 'Medical Bay has no power.', action };
    }
    const targetId = action.target === 'self' ? survivorId : action.target as SurvivorId;
    const target = state.survivors[targetId];
    if (!target || target.status !== 'alive' || target.evacuated) {
      return { accepted: false, reason: 'Invalid patient.', action };
    }
    if (target.location !== survivor.location) {
      return { accepted: false, reason: 'Patient must be in the same room.', action };
    }
    if (target.health >= 100 && target.injuries.length === 0) {
      return { accepted: false, reason: 'Patient does not need treatment.', action };
    }
    return { accepted: true, reason: 'Treatment authorized.', action };
  }

  if (action.type === 'shelter') {
    if (action.target !== 'emergency-shelter') {
      return { accepted: false, reason: 'Invalid shelter destination.', action };
    }
    if (!survivor.location || !getAdjacentRooms(survivor.location).includes('emergency-shelter')) {
      return { accepted: false, reason: 'Shelter is not adjacent.', action };
    }
    return { accepted: true, reason: 'Shelter route authorized.', action };
  }

  if (action.type === 'evacuate') {
    if (action.target !== state.extractionRoom || survivor.location !== state.extractionRoom) {
      return { accepted: false, reason: 'Survivor must reach the extraction room.', action };
    }
    if (!state.extractionOpen) {
      return { accepted: false, reason: 'Extraction is not open.', action };
    }
    if (survivor.evacuated) {
      return { accepted: false, reason: 'Survivor is already evacuated.', action };
    }
    return { accepted: true, reason: 'Evacuation authorized.', action };
  }

  return { accepted: false, reason: 'Unsupported action.', action };
}

function executeAction(state: GameState, survivorId: SurvivorId, action: GameAction): void {
  const survivor = state.survivors[survivorId];

  if (action.type === 'move' && action.target && isRoomId(action.target) && survivor.location) {
    survivor.movement = {
      from: survivor.location,
      to: action.target,
      path: [survivor.location, action.target],
      remainingSeconds: TRAVEL_SECONDS,
      totalSeconds: TRAVEL_SECONDS,
    };
    return;
  }

  if (action.type === 'restore_power') {
    state.generatorOnline = true;
    state.emergencyPower = Math.max(state.emergencyPower, 92);
    state.flags.powerRestored = true;
    state.powerAllocation.heating = true;
    state.powerAllocation.security = false;
    state.doors['lab-b-seal'].locked = false;
    state.rooms['lab-b'].hazard = 'none';
    state.rooms.generator.powered = true;
    state.rooms['lab-b'].powered = true;
    return;
  }

  if (action.type === 'open_door' && action.target === 'lab-b-seal') {
    state.doors['lab-b-seal'].locked = false;
    state.doors['lab-b-seal'].open = true;
    state.rooms['lab-b'].hazard = 'none';
    return;
  }

  if (action.type === 'investigate' && action.target && isRoomId(action.target)) {
    const fact = `Surveyed ${getRoomDefinition(action.target).name}.`;
    if (!survivor.knownFacts.includes(fact)) survivor.knownFacts.push(fact);
    applyInvestigationEvidence(state, survivorId, action.target);
    recordEvent(state, 'investigation', `${survivor.name} investigated ${getRoomDefinition(action.target).name}.`, [survivorId]);
    return;
  }

  if (action.type === 'allocate_power' && action.target) {
    const system = action.target as PowerSystem;
    state.powerAllocation[system] = !state.powerAllocation[system];
    recordEvent(
      state,
      'power',
      `${survivor.name} routed emergency power ${state.powerAllocation[system] ? 'to' : 'away from'} ${system}.`,
      [survivorId],
    );
    return;
  }

  if (action.type === 'upgrade_generator') {
    state.generatorCapacity = Math.min(4, state.generatorCapacity + 1);
    state.flags.generatorUpgraded = true;
    recordEvent(state, 'power', `${survivor.name} upgraded generator capacity to ${state.generatorCapacity} systems.`, [survivorId]);
    return;
  }

  if (action.type === 'treat' && action.target) {
    const targetId = action.target === 'self' ? survivorId : action.target as SurvivorId;
    const target = state.survivors[targetId];
    target.health = clamp(target.health + 25, 0, 100);
    target.exposure = clamp(target.exposure - 15, 0, 100);
    target.injuries = target.injuries.slice(1);
    survivor.fatigue = clamp(survivor.fatigue + 5, 0, 100);
    recordEvent(state, 'treatment', `${survivor.name} treated ${target.name}.`, [survivorId, targetId]);
    return;
  }

  if (action.type === 'shelter' && action.target === 'emergency-shelter') {
    startMovement(state, survivorId, 'emergency-shelter');
    recordEvent(state, 'shelter', `${survivor.name} moved toward the emergency shelter.`, [survivorId]);
    return;
  }

  if (action.type === 'evacuate') {
    survivor.evacuated = true;
    survivor.activity = 'evacuating';
    survivor.radioConnected = false;
    recordEvent(state, 'evacuation', `${survivor.name} was extracted from Vesper Station.`, [survivorId]);
    return;
  }

  recordEvent(state, 'action', `${survivor.name} completed ${action.type}.`, [survivorId]);
}

function seededRandom(state: GameState): number {
  state.rngState = (state.rngState + 0x6d2b79f5) | 0;
  let value = state.rngState;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

function updateExtraction(state: GameState): void {
  if (state.extractionOpen || state.rescueSecondsRemaining > 120) return;
  state.extractionOpen = true;
  state.flags.extractionStarted = true;
  state.narrativeStage = 'extraction';
  state.act = 4;
  recordEvent(state, 'extraction', 'Rescue transmission confirmed. Extraction route is open.', []);
}

function updateScenario(state: GameState): void {
  if (state.ending) return;

  const channelSchedule: Array<{ id: SurvivorId; at: number }> = [
    { id: 'ward', at: 45 },
    { id: 'park', at: 60 },
    { id: 'sokolov', at: 75 },
  ];
  for (const channel of channelSchedule) {
    const survivor = state.survivors[channel.id];
    if (!survivor.radioConnected && state.elapsedSeconds >= channel.at && survivor.status === 'alive') {
      survivor.radioConnected = true;
      recordEvent(state, 'radio', `${survivor.name}'s channel acquired a stable signal.`, [channel.id]);
    }
  }

  if (state.act === 1 && state.elapsedSeconds >= 60) {
    state.act = 2;
    state.narrativeStage = 'conflict';
    recordEvent(state, 'scenario', 'Act II // The station begins to come apart.', []);
  }

  if (state.act <= 2 && state.flags.powerRestored) {
    state.act = 3;
    state.narrativeStage = 'decision';
    recordEvent(state, 'scenario', 'Act III // Every allocation is a choice about who survives.', []);
  }

  updateExtraction(state);
}

export function buildIncidentReport(state: GameState): IncidentReport {
  const significantDecisions: IncidentReport['significantDecisions'] = state.replay
    .filter((entry) => entry.actionResult?.accepted && entry.aiResponse?.action.type !== 'wait')
    .map((entry) => ({
      timestamp: entry.timestamp,
      survivorId: entry.survivorId ?? 'mercer',
      transcript: entry.transcript,
      action: entry.aiResponse!.action,
      accepted: entry.actionResult!.accepted,
      reason: entry.actionResult!.reason,
    }));
  const survivorOutcomes = (['ward', 'mercer', 'park', 'sokolov'] as SurvivorId[]).map((id) => {
    const survivor = state.survivors[id];
    return {
      survivorId: id,
      name: survivor.name,
      status: survivor.status,
      evacuated: survivor.evacuated,
      health: survivor.health,
    };
  });
  const summary = state.ending === 'successful'
    ? 'All four survivors were extracted. The station remains sealed.'
    : state.ending === 'partial'
      ? 'Some survivors were extracted. Vesper Station went silent with personnel still inside.'
      : 'No survivor reached extraction. Vesper Station is dead air.';

  return {
    generatedAt: state.startedAt + state.elapsedSeconds * 1000,
    ending: state.ending ?? 'dead-air',
    summary,
    significantDecisions,
    survivorOutcomes,
    timeline: state.events.map((event) => ({ ...event, characters: [...event.characters] })),
  };
}

function evaluateEnding(state: GameState): void {
  if (state.ending) return;
  const living = (['ward', 'mercer', 'park', 'sokolov'] as SurvivorId[]).filter(
    (id) => state.survivors[id].status === 'alive' && !state.survivors[id].evacuated,
  );
  const evacuated = (['ward', 'mercer', 'park', 'sokolov'] as SurvivorId[]).filter(
    (id) => state.survivors[id].evacuated,
  );
  let ending: GameState['ending'] = null;
  if (evacuated.length === 4) ending = 'successful';
  else if (state.rescueSecondsRemaining <= 0) ending = evacuated.length > 0 ? 'partial' : 'dead-air';
  else if (living.length === 0) ending = evacuated.length > 0 ? 'partial' : 'dead-air';
  if (!ending) return;

  for (const survivor of Object.values(state.survivors)) {
    for (const memory of survivor.memoryEntries) {
      if (memory.kind === 'promise' && !memory.verified && !memory.contradicted) {
        breakPromise(
          state,
          survivor.id,
          memory.id,
          `Rescue ended before the operator fulfilled: ${memory.content}`,
        );
      }
    }
  }

  state.ending = ending;
  state.narrativeStage = 'complete';
  state.act = 5;
  recordEvent(state, 'ending', `Incident concluded: ${ending}.`, evacuated);
  state.report = buildIncidentReport(state);
}

function promiseFulfilled(state: GameState, survivorId: SurvivorId, content: string): boolean {
  const survivor = state.survivors[survivorId];
  const text = content.toLowerCase();
  if (/evacuat|extract|get out/.test(text)) return survivor.evacuated;
  if (/shelter|safe/.test(text)) return survivor.location === 'emergency-shelter';
  if (/medical|treat|doctor/.test(text)) return state.powerAllocation.medical;
  if (/generator|power|heat/.test(text)) {
    return state.generatorOnline && (state.powerAllocation.heating || survivor.location === 'generator');
  }
  return false;
}

function settleFulfilledPromises(state: GameState, survivorId: SurvivorId): void {
  const survivor = state.survivors[survivorId];
  for (const memory of survivor.memoryEntries) {
    if (memory.kind === 'promise' && !memory.verified && !memory.contradicted && promiseFulfilled(state, survivorId, memory.content)) {
      markPromiseKept(state, survivorId, memory.id, `The operator fulfilled the promise: ${memory.content}`);
    }
  }
}

function applyInvestigationEvidence(state: GameState, survivorId: SurvivorId, roomId: RoomId): void {
  const survivor = state.survivors[survivorId];
  const candidate = survivor.memoryEntries
    .filter((memory) =>
      !memory.verified &&
      !memory.contradicted &&
      ['operator_claim', 'deception'].includes(memory.kind) &&
      /approved|authoriz|safe|normal|never|did not|sealed|death|died|order|modif|wiring|experiment|breach|relay/i.test(memory.content),
    )
    .sort((left, right) => right.importance - left.importance)[0];
  if (!candidate) return;
  const evidence = `${survivor.name} found station evidence in ${getRoomDefinition(roomId).name} that conflicts with the earlier account.`;
  const deceivedSubject = candidate.kind === 'deception' ? candidate.subject as SurvivorId : null;
  contradictMemory(state, survivorId, candidate.id, evidence);
  if (deceivedSubject && deceivedSubject !== survivorId && state.survivors[deceivedSubject]) {
    recordRelationshipEvent(state, survivorId, deceivedSubject, 'lied', evidence);
  }
}

function runAutonomousActivities(state: GameState): void {
  if (state.elapsedSeconds < state.nextAutonomousAt || state.ending) return;
  state.nextAutonomousAt = state.elapsedSeconds + 30;
  const living = (['ward', 'mercer', 'park', 'sokolov'] as SurvivorId[]).filter(
    (id) =>
      state.survivors[id].status === 'alive' &&
      !state.survivors[id].evacuated &&
      !state.survivors[id].movement &&
      state.survivors[id].location !== 'emergency-shelter',
  );

  for (const id of living) {
    let target: RoomId | null = null;
    if (id === 'mercer' && !state.generatorOnline) target = 'generator';
    if (id === 'ward' && state.doors['lab-b-seal'].locked) target = 'central-corridor';
    if (id === 'park' && state.powerAllocation.medical && Object.values(state.survivors).some((survivor) => survivor.health < 70)) target = 'medical';
    if (id === 'sokolov' && !state.powerAllocation.security) target = 'security';
    if (!target) continue;
    const next = nextRoomToward(state, id, target);
    if (!next) continue;
    if (startMovement(state, id, next)) {
      const verb = seededRandom(state) > 0.5 ? 'moved' : 'headed';
      recordEvent(state, 'autonomy', `${state.survivors[id].name} ${verb} toward ${getRoomDefinition(target).name}.`, [id]);
    }
  }
}

function runEncounters(state: GameState): void {
  if (state.elapsedSeconds < state.nextEncounterAt || state.ending) return;
  state.nextEncounterAt = state.elapsedSeconds + 45;
  const living = (['ward', 'mercer', 'park', 'sokolov'] as SurvivorId[]).filter(
    (id) => state.survivors[id].status === 'alive' && !state.survivors[id].evacuated && !state.survivors[id].movement,
  );
  for (let left = 0; left < living.length; left += 1) {
    for (let right = left + 1; right < living.length; right += 1) {
      const fromId = living[left];
      const toId = living[right];
      const from = state.survivors[fromId];
      const to = state.survivors[toId];
      if (!from.location || from.location !== to.location) continue;
      const memory = [...from.memoryEntries]
        .filter((entry) => ['fact', 'belief', 'witnessed', 'learned'].includes(entry.kind))
        .sort((a, b) => b.importance - a.importance)[0];
      if (memory) shareMemory(state, fromId, toId, memory.id);
      recordRelationshipEvent(state, fromId, toId, 'protected', `${from.name} and ${to.name} checked on each other.`);
      recordEvent(state, 'encounter', `${from.name} and ${to.name} crossed paths in ${getRoomDefinition(from.location).name}.`, [fromId, toId]);
      appendTransmission(state, {
        channelId: from.channelId,
        speaker: 'system',
        survivorId: null,
        text: `OVERHEARD // ${from.name}: ${memory?.content ?? 'You okay?'} ${to.name}: I heard you.`,
        emotion: null,
        intent: null,
      });
      return;
    }
  }
}

export function applyResponse(
  current: GameState,
  survivorId: SurvivorId,
  playerTranscript: string,
  response: AiResponse,
): { state: GameState; actionResult: ActionResult; response: AiResponse } {
  const state = structuredClone(current);
  if (state.ending) {
    const actionResult: ActionResult = {
      accepted: false,
      reason: 'Incident is already complete.',
      action: response.action,
    };
    return {
      state,
      actionResult,
      response: {
        ...response,
        dialogue: `Negative. ${actionResult.reason}`,
        intent: 'refuse',
        memory: `Action rejected: ${actionResult.reason}`,
      },
    };
  }
  const survivor = state.survivors[survivorId];
  const channelId = survivor?.channelId ?? '05';
  const actionResult = validateAction(state, survivorId, response.action);
  const effectiveResponse: AiResponse =
    !actionResult.accepted && response.action.type !== 'wait'
      ? {
          ...response,
          dialogue: `Negative. ${actionResult.reason}`,
          intent: 'refuse',
          memory: `Action rejected: ${actionResult.reason}`,
        }
      : response;

  appendTransmission(state, {
    channelId,
    speaker: 'operator',
    survivorId: null,
    text: playerTranscript,
    emotion: null,
    intent: null,
  });
  appendTransmission(state, {
    channelId,
    speaker: 'survivor',
    survivorId,
    text: effectiveResponse.dialogue,
    emotion: effectiveResponse.emotion,
    intent: effectiveResponse.intent,
  });

  if (survivor) {
    survivor.emotion = effectiveResponse.emotion;
    survivor.trust = clamp(survivor.trust + effectiveResponse.trustDelta, 0, 100);
    survivor.stress = clamp(survivor.stress + effectiveResponse.stressDelta, 0, 100);
    survivor.fear = clamp(survivor.fear + (effectiveResponse.fearDelta ?? 0), 0, 100);
    survivor.fatigue = clamp(survivor.fatigue + (effectiveResponse.fatigueDelta ?? 0), 0, 100);
    survivor.morale = clamp(survivor.morale + (effectiveResponse.moraleDelta ?? 0), 0, 100);
    for (const [target, delta] of Object.entries(effectiveResponse.relationshipDeltas ?? {})) {
      const targetId = target as SurvivorId;
      survivor.relationships[targetId] = clamp(survivor.relationships[targetId] + delta, 0, 100);
    }
    if (!survivor.memories.includes(effectiveResponse.memory)) {
      survivor.memories.push(effectiveResponse.memory);
      survivor.memories = survivor.memories.slice(-MAX_MEMORIES);
    }
    addCharacterMemory(state, survivorId, {
      kind: 'emotional',
      source: 'operator',
      subject: 'operator',
      content: effectiveResponse.memory,
      confidence: 100,
      importance: 50,
      verified: true,
      contradicted: false,
      characters: [survivorId],
    });
    if (effectiveResponse.intent === 'deceive') {
      addCharacterMemory(state, survivorId, {
        kind: 'deception',
        source: 'survivor',
        subject: survivorId,
        content: effectiveResponse.memory,
        confidence: 55,
        importance: 70,
        verified: false,
        contradicted: false,
        characters: [survivorId],
      });
    }
  }

  recordOperatorCommunication(state, survivorId, playerTranscript);

  if (actionResult.accepted) {
    executeAction(state, survivorId, response.action);
    settleFulfilledPromises(state, survivorId);
    if (response.action.type === 'move') survivor.activity = 'moving';
    if (['restore_power', 'upgrade_generator', 'allocate_power', 'open_door', 'investigate'].includes(response.action.type)) {
      survivor.activity = 'working';
    }
    if (response.action.type === 'treat') survivor.activity = 'treating';
    if (response.action.type === 'shelter' || response.action.type === 'evacuate') survivor.activity = 'evacuating';
  }

  if (survivorId === 'mercer' && playerTranscript.trim()) {
    state.flags.firstContact = true;
    if (!state.flags.fifthSignal && !state.relayEncounter) {
      state.flags.fifthSignal = true;
      state.narrativeStage = 'fifth-signal';
      state.survivors.vale.radioConnected = true;
    }
  }

  if (survivorId === 'vale') {
    state.flags.valeAnswered = true;
  }
  if (survivorId === 'ward') state.flags.wardContact = true;
  if (survivorId === 'park') state.flags.parkContact = true;
  if (survivorId === 'sokolov') state.flags.sokolovContact = true;

  state.replay.push({
    id: `replay-${state.transmissionSequence}`,
    timestamp: state.startedAt + state.elapsedSeconds * 1000,
    elapsedSeconds: state.elapsedSeconds,
    simulationRemainder: state.simulationRemainder,
    channelId,
    survivorId,
    transcript: playerTranscript,
    aiResponse: effectiveResponse,
    actionResult,
  });
  state.replay = state.replay.slice(-100);

  updateScenario(state);
  evaluateEnding(state);

  return { state, actionResult, response: effectiveResponse };
}

export function applyRelayPowerRestored(state: GameState): GameState {
  if (!state.flags.fifthSignal) {
    state.flags.fifthSignal = true;
    state.narrativeStage = 'fifth-signal';
    state.survivors.vale.radioConnected = true;
    state.transmissionSequence += 1;
    state.log.push({
      id: `tx-${state.transmissionSequence}`,
      channelId: '05',
      speaker: 'system',
      survivorId: null,
      text: 'RELAY 04 // LOCAL FEED RESTORED // CARRIER 05 DETECTED',
      emotion: null,
      intent: null,
      timestamp: state.startedAt + state.elapsedSeconds * 1000,
    });
    state.log = state.log.slice(-MAX_LOG_ENTRIES);
  }
  return state;
}

export function replaySimulation(initial: GameState, entries: ReplayEntry[]): GameState {
  let state = structuredClone(initial);
  for (const entry of entries) {
    state = advanceSimulation(state, Math.max(0, entry.elapsedSeconds - state.elapsedSeconds));
    state.simulationRemainder = entry.simulationRemainder;
    if (entry.survivorId && entry.aiResponse) {
      state = applyResponse(state, entry.survivorId, entry.transcript, entry.aiResponse).state;
    }
  }
  return state;
}

export function advanceSimulation(current: GameState, deltaSeconds: number): GameState {
  const state = structuredClone(current);
  let remaining = Math.floor(clamp(deltaSeconds, 0, 300) + state.simulationRemainder + 1e-9);
  state.simulationRemainder = clamp(deltaSeconds, 0, 300) + current.simulationRemainder - remaining;

  while (remaining > 0 && !state.ending) {
    const step = 1;
    remaining -= step;
    state.elapsedSeconds += step;
    state.rescueSecondsRemaining = Math.max(0, state.rescueSecondsRemaining - step);

    const systemsOnline = activePowerCount(state);
    state.emergencyPower = clamp(
      state.emergencyPower -
        (state.generatorOnline ? 0.002 + systemsOnline * 0.001 : 0.035 + systemsOnline * 0.01) * step,
      0,
      100,
    );
    state.stationTemperature = moveToward(
      state.stationTemperature,
      state.powerAllocation.heating ? -4 : -42,
      (state.powerAllocation.heating ? 0.04 : 0.015) * step,
    );

    for (const room of Object.values(state.rooms)) {
      const powered =
        room.id === 'medical'
          ? state.powerAllocation.medical
          : room.id === 'security' || room.id === 'lab-b'
            ? state.powerAllocation.security
            : room.id === 'communications'
              ? state.powerAllocation.communications
              : state.powerAllocation.heating;
      room.powered = powered;
      const target = powered && state.powerAllocation.heating ? -7 : room.hazard === 'cold' ? -58 : -34;
      room.temperature = moveToward(room.temperature, target, (powered ? 0.03 : 0.01) * step);
    }

    for (const survivor of Object.values(state.survivors)) {
      if (survivor.status !== 'alive' || survivor.evacuated) continue;
      if (survivor.movement) {
        survivor.movement.remainingSeconds -= step;
        if (survivor.movement.remainingSeconds <= 0) {
          const destination = survivor.movement.to;
          survivor.location = destination;
          survivor.movement = null;
          survivor.activity = destination === 'emergency-shelter' ? 'resting' : 'idle';
          if (state.rooms[destination].hazard === 'cold') {
            survivor.stress = clamp(survivor.stress + 4, 0, 100);
          }
        }
      }

      if (!survivor.location) continue;
      const room = state.rooms[survivor.location];
      if (room.temperature < -30 || room.hazard === 'cold') {
        survivor.exposure = clamp(survivor.exposure + 0.15 * step, 0, 100);
        survivor.fear = clamp(survivor.fear + 0.02 * step, 0, 100);
        if (room.temperature < -35) survivor.health = clamp(survivor.health - 0.05 * step, 0, 100);
      } else if (survivor.location === 'emergency-shelter') {
        survivor.exposure = clamp(survivor.exposure - 0.2 * step, 0, 100);
        survivor.fatigue = clamp(survivor.fatigue - 0.05 * step, 0, 100);
      }

      if (state.powerAllocation.medical && survivor.location === 'medical') {
        survivor.health = clamp(survivor.health + 0.15 * step, 0, 100);
        survivor.exposure = clamp(survivor.exposure - 0.1 * step, 0, 100);
      }
      survivor.fatigue = clamp(survivor.fatigue + 0.01 * step, 0, 100);

      if (survivor.health <= 0) {
        survivor.status = 'lost';
        survivor.activity = 'lost';
        survivor.radioConnected = false;
        recordEvent(state, 'loss', `${survivor.name} was lost inside Vesper Station.`, [survivor.id]);
      }
    }

    updateScenario(state);
    runAutonomousActivities(state);
    runEncounters(state);
    evaluateEnding(state);
  }

  return state;
}
