import type {
  CharacterMemory,
  GameState,
  MemoryKind,
  SurvivorId,
} from '../types.js';

export const MAX_STRUCTURED_MEMORIES = 40;
export const SHAREABLE_MEMORY_KINDS: readonly MemoryKind[] = ['fact', 'belief', 'witnessed', 'learned'];

export type NewCharacterMemory = Omit<CharacterMemory, 'id' | 'timestamp'>;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function addCharacterMemory(
  state: GameState,
  survivorId: SurvivorId,
  input: NewCharacterMemory,
): CharacterMemory {
  const survivor = state.survivors[survivorId];
  const duplicate = survivor.memoryEntries.find(
    (memory) =>
      memory.kind === input.kind &&
      memory.source === input.source &&
      memory.subject === input.subject &&
      memory.content === input.content,
  );
  if (duplicate) return duplicate;

  state.memorySequence += 1;
  const memory: CharacterMemory = {
    ...input,
    id: `mem-${state.memorySequence}`,
    timestamp: state.startedAt + state.elapsedSeconds * 1000,
    confidence: clamp(input.confidence, 0, 100),
    importance: clamp(input.importance, 0, 100),
    characters: [...new Set(input.characters)],
  };
  survivor.memoryEntries.push(memory);
  survivor.memoryEntries = survivor.memoryEntries.slice(-MAX_STRUCTURED_MEMORIES);
  return memory;
}

export function recordOperatorCommunication(
  state: GameState,
  survivorId: SurvivorId,
  text: string,
): CharacterMemory {
  const survivor = state.survivors[survivorId];
  const confidence = clamp(45 + Math.round(survivor.trust / 2), 20, 95);
  const claim = addCharacterMemory(state, survivorId, {
    kind: 'operator_claim',
    source: 'operator',
    subject: 'operator',
    content: text,
    confidence,
    importance: 45,
    verified: false,
    contradicted: false,
    characters: [survivorId],
  });

  if (/\bpromise\b|\bi will\b|\bi'll\b|trust me/i.test(text)) {
    addCharacterMemory(state, survivorId, {
      kind: 'promise',
      source: 'operator',
      subject: 'operator-promise',
      content: text,
      confidence,
      importance: 80,
      verified: false,
      contradicted: false,
      characters: [survivorId],
    });
  }

  return claim;
}

export function shareMemory(
  state: GameState,
  fromId: SurvivorId,
  toId: SurvivorId,
  memoryId: string,
): boolean {
  if (fromId === toId) return false;
  const from = state.survivors[fromId];
  const to = state.survivors[toId];
  if (!from || !to || from.status !== 'alive' || to.status !== 'alive') return false;
  if (!from.location || from.location !== to.location || from.movement || to.movement) return false;
  const original = from.memoryEntries.find((memory) => memory.id === memoryId);
  if (!original) return false;
  if (!SHAREABLE_MEMORY_KINDS.includes(original.kind)) return false;

  addCharacterMemory(state, toId, {
    kind: 'learned',
    source: 'survivor',
    subject: original.subject,
    content: `${from.name} said: ${original.content}`,
    confidence: clamp(original.confidence - 15, 10, 90),
    importance: original.importance,
    verified: false,
    contradicted: original.contradicted,
    characters: [...new Set([...original.characters, fromId, toId])],
  });
  return true;
}

export function contradictMemory(
  state: GameState,
  survivorId: SurvivorId,
  memoryId: string,
  evidence: string,
): void {
  const survivor = state.survivors[survivorId];
  const memory = survivor.memoryEntries.find((entry) => entry.id === memoryId);
  if (!memory || memory.contradicted) return;
  memory.contradicted = true;
  memory.confidence = clamp(memory.confidence - 35, 0, 100);
  addCharacterMemory(state, survivorId, {
    kind: 'fact',
    source: 'witnessed',
    subject: memory.subject,
    content: evidence,
    confidence: 90,
    importance: Math.max(70, memory.importance),
    verified: true,
    contradicted: false,
    characters: [survivorId],
  });
  survivor.trust = clamp(survivor.trust - 8, 0, 100);
  survivor.morale = clamp(survivor.morale - 5, 0, 100);
  survivor.stress = clamp(survivor.stress + 4, 0, 100);
}

export function breakPromise(
  state: GameState,
  survivorId: SurvivorId,
  memoryId: string,
  evidence: string,
): void {
  const survivor = state.survivors[survivorId];
  const memory = survivor.memoryEntries.find((entry) => entry.id === memoryId);
  if (!memory || memory.kind !== 'promise' || memory.contradicted) return;
  memory.contradicted = true;
  memory.confidence = clamp(memory.confidence - 45, 0, 100);
  addCharacterMemory(state, survivorId, {
    kind: 'fact',
    source: 'witnessed',
    subject: memory.subject,
    content: evidence,
    confidence: 95,
    importance: Math.max(85, memory.importance),
    verified: true,
    contradicted: false,
    characters: [survivorId],
  });
  survivor.trust = clamp(survivor.trust - 12, 0, 100);
  survivor.morale = clamp(survivor.morale - 8, 0, 100);
  survivor.stress = clamp(survivor.stress + 6, 0, 100);
}

export function markPromiseKept(
  state: GameState,
  survivorId: SurvivorId,
  memoryId: string,
  evidence: string,
): void {
  const survivor = state.survivors[survivorId];
  const memory = survivor.memoryEntries.find((entry) => entry.id === memoryId);
  if (!memory || memory.kind !== 'promise' || memory.contradicted || memory.verified) return;
  memory.verified = true;
  memory.confidence = 100;
  addCharacterMemory(state, survivorId, {
    kind: 'fact',
    source: 'witnessed',
    subject: memory.subject,
    content: evidence,
    confidence: 100,
    importance: Math.max(80, memory.importance),
    verified: true,
    contradicted: false,
    characters: [survivorId],
  });
  survivor.trust = clamp(survivor.trust + 6, 0, 100);
  survivor.morale = clamp(survivor.morale + 4, 0, 100);
  survivor.stress = clamp(survivor.stress - 3, 0, 100);
}

export function getRelationship(state: GameState, fromId: SurvivorId, toId: SurvivorId): number {
  return state.survivors[fromId]?.relationships[toId] ?? 0;
}

export function adjustRelationship(
  state: GameState,
  fromId: SurvivorId,
  toId: SurvivorId,
  delta: number,
): void {
  if (fromId === toId) return;
  const survivor = state.survivors[fromId];
  survivor.relationships[toId] = clamp(survivor.relationships[toId] + delta, 0, 100);
}

export type RelationshipEvent =
  | 'protected'
  | 'abandoned'
  | 'endangered'
  | 'lied'
  | 'promise-kept'
  | 'concealed';

export function recordRelationshipEvent(
  state: GameState,
  fromId: SurvivorId,
  toId: SurvivorId,
  event: RelationshipEvent,
  content: string,
): void {
  const deltas: Record<RelationshipEvent, number> = {
    protected: 12,
    abandoned: -18,
    endangered: -15,
    lied: -20,
    'promise-kept': 10,
    concealed: -8,
  };
  adjustRelationship(state, fromId, toId, deltas[event]);
  addCharacterMemory(state, fromId, {
    kind: 'emotional',
    source: 'witnessed',
    subject: toId,
    content,
    confidence: 95,
    importance: 75,
    verified: true,
    contradicted: false,
    characters: [fromId, toId],
  });
}

export function getMemoriesByKind(
  state: GameState,
  survivorId: SurvivorId,
  kind: MemoryKind,
): CharacterMemory[] {
  return state.survivors[survivorId].memoryEntries.filter((memory) => memory.kind === kind);
}
