import type { AiResponse, ChannelId, EntityResponse, EntityStage, GameAction, ProviderInfo, SurvivorId } from './schemas.js';

export type { AiResponse, ChannelId, EntityResponse, EntityStage, GameAction, ProviderInfo, SurvivorId } from './schemas.js';

export type RoomId =
  | 'communications'
  | 'medical'
  | 'generator'
  | 'central-corridor'
  | 'lab-a'
  | 'lab-b'
  | 'storage'
  | 'security'
  | 'maintenance-tunnel'
  | 'emergency-shelter';

export type SurvivorStatus = 'alive' | 'unknown' | 'deceased' | 'lost';
export type NarrativeStage =
  | 'opening'
  | 'first-contact'
  | 'fifth-signal'
  | 'conflict'
  | 'decision'
  | 'extraction'
  | 'escape'
  | 'complete';

export type MemoryKind =
  | 'fact'
  | 'belief'
  | 'operator_claim'
  | 'witnessed'
  | 'learned'
  | 'secret'
  | 'promise'
  | 'deception'
  | 'emotional';

export type MemorySource =
  | 'simulation'
  | 'operator'
  | 'witnessed'
  | 'survivor'
  | 'document'
  | 'broadcast'
  | 'narrative';

export interface CharacterMemory {
  id: string;
  kind: MemoryKind;
  source: MemorySource;
  timestamp: number;
  subject: string;
  content: string;
  confidence: number;
  importance: number;
  verified: boolean;
  contradicted: boolean;
  characters: SurvivorId[];
}

export type SurvivorActivity =
  | 'idle'
  | 'moving'
  | 'working'
  | 'resting'
  | 'treating'
  | 'hiding'
  | 'evacuating'
  | 'lost';

export type PowerSystem = 'heating' | 'medical' | 'security' | 'communications';
export type EndingId = 'successful' | 'partial' | 'dead-air';

export interface SimulationEvent {
  id: string;
  timestamp: number;
  type: string;
  text: string;
  characters: SurvivorId[];
}

export interface IncidentDecision {
  timestamp: number;
  survivorId: SurvivorId;
  transcript: string;
  action: GameAction;
  accepted: boolean;
  reason: string;
}

export interface IncidentReport {
  generatedAt: number;
  ending: EndingId;
  summary: string;
  significantDecisions: IncidentDecision[];
  survivorOutcomes: Array<{
    survivorId: SurvivorId;
    name: string;
    status: SurvivorStatus;
    evacuated: boolean;
    health: number;
  }>;
  timeline: SimulationEvent[];
}

export interface SessionUsage {
  requests: number;
  fallbacks: number;
  failures: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostCny: number;
  costConfigured: boolean;
  totalLatencyMs: number;
  lastLatencyMs: number;
  audioRequests: number;
  audioFallbacks: number;
  audioAsrFallbacks: number;
  audioTtsFallbacks: number;
  audioFailures: number;
  audioLatencyMs: number;
  audioEstimatedCostCny: number;
}

export interface ReplayEntry {
  id: string;
  timestamp: number;
  elapsedSeconds: number;
  simulationRemainder: number;
  channelId: ChannelId;
  survivorId: SurvivorId | null;
  transcript: string;
  aiResponse: AiResponse | null;
  actionResult: ActionResult | null;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  shortName: string;
  x: number;
  y: number;
  width: number;
  height: number;
  connections: RoomId[];
}

export interface RoomState {
  id: RoomId;
  name: string;
  temperature: number;
  powered: boolean;
  hazard: 'none' | 'cold' | 'electrical' | 'sealed';
}

export interface MovementState {
  from: RoomId;
  to: RoomId;
  path: RoomId[];
  remainingSeconds: number;
  totalSeconds: number;
}

export interface SurvivorState {
  id: SurvivorId;
  name: string;
  channelId: ChannelId;
  age: number;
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
  activity: SurvivorActivity;
  injuries: string[];
  exposure: number;
  knownFacts: string[];
  privateFacts: string[];
  memories: string[];
  memoryEntries: CharacterMemory[];
  relationships: Record<SurvivorId, number>;
  evacuated: boolean;
  movement: MovementState | null;
}

export type PublicSurvivorState = Pick<
  SurvivorState,
  | 'id'
  | 'name'
  | 'channelId'
  | 'age'
  | 'location'
  | 'health'
  | 'status'
  | 'radioConnected'
  | 'objective'
  | 'activity'
  | 'injuries'
  | 'evacuated'
  | 'movement'
> & {
  condition: 'stable' | 'injured' | 'exposed' | 'critical' | 'lost';
  stressLabel: 'composed' | 'uneasy' | 'strained' | 'panicking';
  moraleLabel: 'determined' | 'shaken' | 'despondent';
  cooperationLabel: 'trusting' | 'cooperative' | 'guarded' | 'hostile';
};

export interface Transmission {
  id: string;
  channelId: ChannelId;
  speaker: 'operator' | 'survivor' | 'system';
  survivorId: SurvivorId | null;
  text: string;
  emotion: AiResponse['emotion'] | null;
  intent: AiResponse['intent'] | EntityResponse['intent'] | null;
  timestamp: number;
}

export type PublicTransmission = Omit<Transmission, 'emotion' | 'intent'>;

export interface GameState {
  sessionId: string;
  startedAt: number;
  elapsedSeconds: number;
  transmissionSequence: number;
  memorySequence: number;
  eventSequence: number;
  seed: number;
  rngState: number;
  simulationSpeed: number;
  simulationRemainder: number;
  demoMode: boolean;
  relayEncounter: boolean;
  emergencyPower: number;
  generatorOnline: boolean;
  generatorCapacity: number;
  powerAllocation: Record<PowerSystem, boolean>;
  stationTemperature: number;
  rooms: Record<RoomId, RoomState>;
  survivors: Record<SurvivorId, SurvivorState>;
  doors: Record<string, { id: string; locked: boolean; open: boolean }>;
  flags: Record<string, boolean>;
  narrativeStage: NarrativeStage;
  act: 1 | 2 | 3 | 4 | 5;
  rescueSecondsRemaining: number;
  nextAutonomousAt: number;
  nextEncounterAt: number;
  extractionOpen: boolean;
  extractionRoom: RoomId;
  ending: EndingId | null;
  report: IncidentReport | null;
  events: SimulationEvent[];
  replay: ReplayEntry[];
  usage: SessionUsage;
  log: Transmission[];
  provider: ProviderInfo;
}

export type PublicGameState = Omit<GameState, 'survivors' | 'replay' | 'log'> & {
  survivors: Record<SurvivorId, PublicSurvivorState>;
  log: PublicTransmission[];
};

export interface ActionResult {
  accepted: boolean;
  reason: string;
  action: GameAction;
}

export interface TransmissionResult {
  state: GameState;
  response: AiResponse | null;
  actionResult: ActionResult | null;
  provider: ProviderInfo;
}

export interface EntityTransmissionResult {
  state: GameState;
  response: EntityResponse;
  provider: ProviderInfo;
  fallback: boolean;
}

export type PublicTransmissionResult = Omit<TransmissionResult, 'state'> & {
  state: PublicGameState;
};

export interface CharacterContext {
  character: {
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
    objective: string;
    motivation: string;
    riskTolerance: number;
    decisionTendencies: string[];
    activity: SurvivorActivity;
    injuries: string[];
    exposure: number;
  };
  knownFacts: string[];
  privateFacts: string[];
  relationships: Array<{ id: SurvivorId; name: string; value: number }>;
  memories: Record<MemoryKind, CharacterMemory[]>;
  recentConversation: Transmission[];
  importantMemories: string[];
  availableActions: Array<{ type: GameAction['type']; target: string | null; description: string }>;
  environment: {
    elapsedSeconds: number;
    emergencyPower: number;
    generatorOnline: boolean;
    stationTemperature: number;
    powerAllocation: Record<PowerSystem, boolean>;
    generatorCapacity: number;
    rescueSecondsRemaining: number;
    extractionOpen: boolean;
    adjacentRooms: RoomId[];
    roomHazards: string[];
    narrativeStage: NarrativeStage;
    act: GameState['act'];
    recentEvents: SimulationEvent[];
  };
  latestPlayerTransmission: string;
}

export interface EntityContext {
  sessionId: string;
  entity: {
    id: 'vale';
    name: string;
    channelId: '05';
    status: 'deceased';
    personality: string;
    speakingStyle: string;
  };
  stage: EntityStage;
  knowledge: {
    operatorPhrases: string[];
    confirmedEvents: SimulationEvent[];
  };
  latestPlayerTransmission: string;
}
