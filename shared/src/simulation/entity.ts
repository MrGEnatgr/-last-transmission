import type { EntityResponse, EntityStage, GameState, Transmission } from '../types.js';
import { filterVisibleSimulationEvents } from './visibility.js';
import { MAX_LOG_ENTRIES } from './simulation.js';

const WARNING_EVENT_TYPES = new Set(['power', 'extraction', 'ending', 'loss']);

export function deriveEntityStage(state: GameState): EntityStage {
  const hasAnswered = state.flags.valeAnswered || state.log.some(
    (entry) => entry.channelId === '05' && entry.speaker === 'survivor' && entry.survivorId === 'vale',
  );
  if (!hasAnswered) return 'contact';
  return filterVisibleSimulationEvents(state.events, 'vale').some(
    (event) => WARNING_EVENT_TYPES.has(event.type),
  )
    ? 'warning'
    : 'echo';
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

export function applyEntityExchange(
  current: GameState,
  playerTranscript: string,
  response: EntityResponse,
): GameState {
  const state = structuredClone(current);
  appendTransmission(state, {
    channelId: '05',
    speaker: 'operator',
    survivorId: null,
    text: playerTranscript,
    emotion: null,
    intent: null,
  });
  appendTransmission(state, {
    channelId: '05',
    speaker: 'survivor',
    survivorId: 'vale',
    text: response.dialogue,
    emotion: response.emotion,
    intent: response.intent,
  });
  state.flags.valeAnswered = true;
  return state;
}
