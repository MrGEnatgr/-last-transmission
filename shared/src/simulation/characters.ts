import type { AiResponse, ChannelId, RoomId, SurvivorId, SurvivorState, SurvivorStatus } from '../types.js';

export interface CharacterDefinition {
  id: SurvivorId;
  name: string;
  channelId: ChannelId;
  age: number;
  personality: string;
  speakingStyle: string;
  location: RoomId | null;
  health: number;
  stress: number;
  fear: number;
  fatigue: number;
  morale: number;
  trust: number;
  emotion: AiResponse['emotion'];
  status: SurvivorStatus;
  radioConnected: boolean;
  objective: string;
  motivation: string;
  riskTolerance: number;
  decisionTendencies: string[];
  activity: SurvivorState['activity'];
  injuries: string[];
  exposure: number;
  knownFacts: string[];
  privateFacts: string[];
  relationships: Record<SurvivorId, number>;
}

export const CHARACTER_DEFINITIONS: Record<SurvivorId, CharacterDefinition> = {
  ward: {
    id: 'ward',
    name: 'Dr. Evelyn Ward',
    channelId: '01',
    age: 47,
    personality: 'Professional, composed, intelligent and authoritative. Prioritizes containment and institutional control.',
    speakingStyle: 'Precise, clipped, formal. Uses station terminology and answers only what she chooses to answer.',
    location: 'communications',
    health: 92,
    stress: 44,
    fear: 28,
    fatigue: 38,
    morale: 62,
    trust: 35,
    emotion: 'guarded',
    status: 'alive',
    radioConnected: true,
    objective: 'Restore secure communications and contain the Laboratory B incident.',
    motivation: 'Prevent the circumstances surrounding Adrian Vale’s death from becoming public.',
    riskTolerance: 38,
    decisionTendencies: ['containment-first', 'evidence-guarded', 'authoritative'],
    activity: 'working',
    injuries: [],
    exposure: 0,
    knownFacts: ['Primary generator is offline.', 'External communications have failed.', 'Laboratory B is sealed.'],
    privateFacts: ['She authorized an experiment that continued beyond its approved operating conditions.'],
    relationships: { ward: 100, mercer: 25, park: 45, sokolov: 75, vale: 30 },
  },
  mercer: {
    id: 'mercer',
    name: 'Daniel Mercer',
    channelId: '02',
    age: 36,
    personality: 'Practical, exhausted, direct and occasionally sarcastic. Protective and unwilling to abandon people.',
    speakingStyle: 'Short sentences, plain mechanical language, dry humor under stress. Never sounds like a generic assistant.',
    location: 'storage',
    health: 88,
    stress: 58,
    fear: 54,
    fatigue: 66,
    morale: 55,
    trust: 50,
    emotion: 'afraid',
    status: 'alive',
    radioConnected: true,
    objective: 'Reach the generator and restore enough power for heating.',
    motivation: 'Get himself and Naomi out alive.',
    riskTolerance: 62,
    decisionTendencies: ['practical', 'protective', 'promise-sensitive'],
    activity: 'working',
    injuries: ['bruised ribs'],
    exposure: 8,
    knownFacts: ['Emergency heating is failing.', 'The generator room is beside storage.'],
    privateFacts: ['He discovered undocumented modifications to the station’s electrical network.'],
    relationships: { ward: 20, mercer: 100, park: 85, sokolov: 65, vale: 55 },
  },
  park: {
    id: 'park',
    name: 'Naomi Park',
    channelId: '03',
    age: 27,
    personality: 'Observant, compassionate, anxious and intelligent. Notices inconsistencies others miss.',
    speakingStyle: 'Careful, observant, apologetic when anxious. Asks concrete questions and becomes decisive when others are at risk.',
    location: 'medical',
    health: 96,
    stress: 62,
    fear: 68,
    fatigue: 42,
    morale: 48,
    trust: 55,
    emotion: 'anxious',
    status: 'alive',
    radioConnected: true,
    objective: 'Reach the Medical Bay and treat any injured survivors.',
    motivation: 'Understand what happened to Adrian.',
    riskTolerance: 34,
    decisionTendencies: ['observant', 'empathetic', 'risk-averse'],
    activity: 'idle',
    injuries: [],
    exposure: 4,
    knownFacts: ['Medical Bay has emergency lights.', 'The station is getting colder.'],
    privateFacts: ['She witnessed something inconsistent with the official account of Adrian’s death.'],
    relationships: { ward: 25, mercer: 80, park: 100, sokolov: 35, vale: 70 },
  },
  sokolov: {
    id: 'sokolov',
    name: 'Viktor Sokolov',
    channelId: '04',
    age: 43,
    personality: 'Disciplined, suspicious, restrained and difficult to persuade. Values evidence over authority.',
    speakingStyle: 'Dry, direct, challenging. Uses security language and asks for proof.',
    location: 'security',
    health: 98,
    stress: 38,
    fear: 32,
    fatigue: 34,
    morale: 68,
    trust: 30,
    emotion: 'guarded',
    status: 'alive',
    radioConnected: true,
    objective: 'Secure the containment perimeter and verify the operator’s claims.',
    motivation: 'Prevent anything associated with the incident from leaving the station.',
    riskTolerance: 48,
    decisionTendencies: ['evidence-first', 'protective', 'independent'],
    activity: 'working',
    injuries: [],
    exposure: 2,
    knownFacts: ['Security doors are on emergency power.', 'Lab B is sealed.'],
    privateFacts: ['He sealed Laboratory B under direct orders from Ward.'],
    relationships: { ward: 70, mercer: 40, park: 55, sokolov: 100, vale: 45 },
  },
  vale: {
    id: 'vale',
    name: 'Dr. Adrian Vale',
    channelId: '05',
    age: 39,
    personality: 'Calm, polite, unnaturally composed. Possesses information he should not have and never explains his nature.',
    speakingStyle: 'Measured, courteous, unsettlingly certain. Speaks as if the emergency is a shared memory.',
    location: null,
    health: 0,
    stress: 0,
    fear: 0,
    fatigue: 0,
    morale: 0,
    trust: 20,
    emotion: 'calm',
    status: 'deceased',
    radioConnected: false,
    objective: 'Remain on the edge of the operator’s awareness.',
    motivation: 'Unknown.',
    riskTolerance: 100,
    decisionTendencies: ['calm', 'evasive', 'quietly reassuring'],
    activity: 'idle',
    injuries: [],
    exposure: 0,
    knownFacts: ['Knows the station layout and survivors.'],
    privateFacts: ['Personnel record lists his death eleven days ago.'],
    relationships: { ward: 30, mercer: 55, park: 70, sokolov: 45, vale: 100 },
  },
};

export function createSurvivorState(definition: CharacterDefinition): SurvivorState {
  return {
    id: definition.id,
    name: definition.name,
    channelId: definition.channelId,
    age: definition.age,
    location: definition.location,
    health: definition.health,
    stress: definition.stress,
    fear: definition.fear,
    fatigue: definition.fatigue,
    morale: definition.morale,
    trust: definition.trust,
    emotion: definition.emotion,
    status: definition.status,
    radioConnected: definition.radioConnected,
    objective: definition.objective,
    motivation: definition.motivation,
    riskTolerance: definition.riskTolerance,
    decisionTendencies: [...definition.decisionTendencies],
    activity: definition.activity,
    injuries: [...definition.injuries],
    exposure: definition.exposure,
    knownFacts: [...definition.knownFacts],
    privateFacts: [...definition.privateFacts],
    memories: [],
    memoryEntries: definition.privateFacts.map((fact, index) => ({
      id: `${definition.id}-secret-${index + 1}`,
      kind: 'secret' as const,
      source: 'narrative' as const,
      timestamp: 0,
      subject: definition.id,
      content: fact,
      confidence: 100,
      importance: 90,
      verified: true,
      contradicted: false,
      characters: [definition.id],
    })),
    relationships: { ...definition.relationships },
    evacuated: false,
    movement: null,
  };
}
