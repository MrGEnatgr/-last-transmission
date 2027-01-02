import { describe, expect, it } from 'vitest';
import type { MemoryKind, ProviderInfo } from '../src/index.js';
import {
  addCharacterMemory,
  createInitialState,
  shareMemory,
} from '../src/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };
const sessionId = '11111111-1111-4111-8111-111111111111';

function coLocatedState() {
  const state = createInitialState(sessionId, provider);
  state.survivors.ward.location = 'central-corridor';
  state.survivors.mercer.location = 'central-corridor';
  return state;
}

describe('M4 memory-sharing allowlist', () => {
  it.each<MemoryKind>([
    'operator_claim',
    'secret',
    'promise',
    'deception',
    'emotional',
  ])('refuses to share %s memories even when survivors are co-located', (kind) => {
    const state = coLocatedState();
    const memory = addCharacterMemory(state, 'ward', {
      kind,
      source: kind === 'operator_claim' || kind === 'promise' ? 'operator' : 'narrative',
      subject: 'private-boundary',
      content: `Private ${kind} content must stay on Channel 01.`,
      confidence: 100,
      importance: 90,
      verified: true,
      contradicted: false,
      characters: ['ward'],
    });
    const memorySequence = state.memorySequence;
    const recipientMemories = structuredClone(state.survivors.mercer.memoryEntries);

    expect(shareMemory(state, 'ward', 'mercer', memory.id)).toBe(false);
    expect(state.memorySequence).toBe(memorySequence);
    expect(state.survivors.mercer.memoryEntries).toEqual(recipientMemories);
  });

  it.each<MemoryKind>(['fact', 'belief', 'witnessed', 'learned'])(
    'shares %s memories as attributed learned knowledge',
    (kind) => {
      const state = coLocatedState();
      const memory = addCharacterMemory(state, 'ward', {
        kind,
        source: kind === 'witnessed' ? 'witnessed' : kind === 'learned' ? 'survivor' : 'simulation',
        subject: 'station',
        content: 'The Laboratory B seal is engaged.',
        confidence: 90,
        importance: 80,
        verified: kind === 'fact' || kind === 'witnessed',
        contradicted: false,
        characters: ['ward'],
      });

      expect(shareMemory(state, 'ward', 'mercer', memory.id)).toBe(true);
      expect(state.survivors.mercer.memoryEntries).toEqual(expect.arrayContaining([
        expect.objectContaining({
          kind: 'learned',
          source: 'survivor',
          content: 'Dr. Evelyn Ward said: The Laboratory B seal is engaged.',
          verified: false,
        }),
      ]));
    },
  );
});
