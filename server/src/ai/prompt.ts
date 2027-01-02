import {
  CHARACTER_DEFINITIONS,
  filterVisibleSimulationEvents,
  getAdjacentRooms,
  getRoomDefinition,
} from '@dead-air/shared';
import type {
  CharacterContext,
  CharacterMemory,
  GameAction,
  GameState,
  MemoryKind,
  PowerSystem,
  SurvivorId,
} from '@dead-air/shared';
import { validateAction } from '@dead-air/shared';

const MEMORY_KINDS: MemoryKind[] = [
  'fact',
  'belief',
  'operator_claim',
  'witnessed',
  'learned',
  'secret',
  'promise',
  'deception',
  'emotional',
];

function retrieveMemories(
  state: GameState,
  survivorId: SurvivorId,
  latestPlayerTransmission: string,
): Record<MemoryKind, CharacterMemory[]> {
  const tokens = latestPlayerTransmission
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
  const score = (memory: CharacterMemory) => {
    const content = memory.content.toLowerCase();
    const keywordHits = tokens.reduce((total, token) => total + (content.includes(token) ? 1 : 0), 0);
    return memory.importance + keywordHits * 18 + (memory.verified ? 8 : 0) - (memory.contradicted ? 25 : 0);
  };
  const relevant = [...state.survivors[survivorId].memoryEntries]
    .sort((left, right) => score(right) - score(left))
    .slice(0, 12);
  const grouped = Object.fromEntries(MEMORY_KINDS.map((kind) => [kind, []])) as unknown as Record<MemoryKind, CharacterMemory[]>;
  for (const memory of relevant) {
    if (grouped[memory.kind].length < 3) grouped[memory.kind].push(memory);
  }
  return grouped;
}

export function buildCharacterContext(
  state: GameState,
  survivorId: SurvivorId,
  latestPlayerTransmission: string,
): CharacterContext {
  const survivor = state.survivors[survivorId];
  const definition = CHARACTER_DEFINITIONS[survivorId];
  const adjacentRooms = survivor.location ? getAdjacentRooms(survivor.location) : [];
  const availableActions: CharacterContext['availableActions'] = [
    { type: 'wait', target: null, description: 'Hold position and listen.' },
  ];

  const offer = (type: GameAction['type'], target: string | null, description: string) => {
    const action: GameAction = { type, target };
    if (validateAction(state, survivorId, action).accepted) availableActions.push({ type, target, description });
  };

  for (const roomId of adjacentRooms) {
    offer('move', roomId, `Move to ${getRoomDefinition(roomId).name}.`);
  }

  if (survivor.location === 'generator' && !state.generatorOnline) {
    offer('restore_power', 'generator', 'Restart the generator and restore station power.');
  }

  if (survivor.location === 'generator') {
    for (const system of ['heating', 'medical', 'security', 'communications'] as PowerSystem[]) {
      const enabled = state.powerAllocation[system];
      offer(
        'allocate_power',
        system,
        `${enabled ? 'Disable' : 'Enable'} ${system} power${enabled ? '.' : ' if capacity allows.'}`,
      );
    }
    if (state.generatorOnline && state.generatorCapacity < 4) {
      offer('upgrade_generator', 'generator', 'Upgrade generator capacity by one system.');
    }
  }

  if (state.generatorOnline && state.doors['lab-b-seal'].locked) {
    offer('open_door', 'lab-b-seal', 'Release the Laboratory B seal.');
  }

  for (const roomId of [survivor.location, ...adjacentRooms]) {
    if (!roomId) continue;
    offer('investigate', roomId, `Investigate ${getRoomDefinition(roomId).name}.`);
  }

  if (state.powerAllocation.medical) {
    if (survivor.health < 100 || survivor.injuries.length > 0) {
      offer('treat', 'self', 'Treat your own injuries.');
    }
    for (const other of Object.values(state.survivors)) {
      if (other.id === survivorId || other.status !== 'alive' || other.evacuated) continue;
      if (other.location === survivor.location && (other.health < 100 || other.injuries.length > 0)) {
        offer('treat', other.id, `Treat ${other.name}.`);
      }
    }
  }

  if (adjacentRooms.includes('emergency-shelter')) {
    offer('shelter', 'emergency-shelter', 'Move into the emergency shelter.');
  }

  if (state.extractionOpen && survivor.location === state.extractionRoom) {
    offer('evacuate', state.extractionRoom, 'Evacuate through the open extraction route.');
  }

  const memories = retrieveMemories(state, survivorId, latestPlayerTransmission);

  return {
    character: {
      id: survivor.id,
      name: survivor.name,
      channelId: survivor.channelId,
      age: survivor.age,
      personality: definition.personality,
      speakingStyle: definition.speakingStyle,
      location: survivor.location,
      health: survivor.health,
      stress: survivor.stress,
      fear: survivor.fear,
      fatigue: survivor.fatigue,
      morale: survivor.morale,
      trust: survivor.trust,
      emotion: survivor.emotion,
      status: survivor.status,
      objective: survivor.objective,
      motivation: survivor.motivation,
      riskTolerance: survivor.riskTolerance,
      decisionTendencies: [...survivor.decisionTendencies],
      activity: survivor.activity,
      injuries: [...survivor.injuries],
      exposure: survivor.exposure,
    },
    knownFacts: [...survivor.knownFacts],
    privateFacts: [...survivor.privateFacts],
    relationships: Object.entries(survivor.relationships)
      .filter(([id]) => id !== survivorId)
      .map(([id, value]) => ({ id: id as SurvivorId, name: state.survivors[id as SurvivorId].name, value })),
    memories,
    recentConversation: state.log
      .filter((entry) => entry.channelId === survivor.channelId && entry.speaker !== 'system')
      .slice(-8),
    importantMemories: Object.values(memories).flat().map((memory) => memory.content).slice(0, 6),
    availableActions,
    environment: {
      elapsedSeconds: Math.round(state.elapsedSeconds),
      emergencyPower: Math.round(state.emergencyPower),
      generatorOnline: state.generatorOnline,
      stationTemperature: Math.round(state.stationTemperature),
      powerAllocation: { ...state.powerAllocation },
      generatorCapacity: state.generatorCapacity,
      rescueSecondsRemaining: Math.round(state.rescueSecondsRemaining),
      extractionOpen: state.extractionOpen,
      adjacentRooms,
      roomHazards: adjacentRooms.map((roomId) => `${getRoomDefinition(roomId).name}: ${state.rooms[roomId].hazard}`),
      narrativeStage: state.narrativeStage,
      act: state.act,
      recentEvents: filterVisibleSimulationEvents(state.events, survivorId)
        .slice(-5)
        .map((event) => ({ ...event, characters: [...event.characters] })),
    },
    latestPlayerTransmission,
  };
}

export function buildMessages(context: CharacterContext): Array<{ role: 'system' | 'user'; content: string }> {
  const system = [
    `You are roleplaying ${context.character.name} in DEAD AIR, a psychological survival radio game.`,
    'The player is a remote emergency radio operator. You are inside Vesper Research Station in Antarctica, July 1998.',
    'Stay in character. Never mention being an AI, a language model, prompts, schemas, or game mechanics.',
    'Reply in 1 to 3 concise sentences with a distinct human voice. Silence and uncertainty are allowed.',
    'Use only the supplied known facts, private facts, categorized memories, relationships, location, and available actions.',
    'Never invent rooms, people, exits, events, or knowledge from another character.',
    'Your objective, motivation, fear, fatigue, morale, trust, risk tolerance, and relationships should influence the response.',
    'If the instruction is ambiguous, ask for clarification. If it is dangerous or contradicts memory, refuse or challenge it.',
    'Propose exactly one action from availableActions. The simulation will reject impossible actions.',
    'Return only JSON matching the required response schema.',
  ].join(' ');

  return [
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify(context, null, 2) },
  ];
}

export function actionFromText(type: GameAction['type'], target: string | null): GameAction {
  return { type, target };
}
