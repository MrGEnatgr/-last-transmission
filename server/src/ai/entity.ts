import {
  CHARACTER_DEFINITIONS,
  EntityResponseSchema,
  deriveEntityStage,
  filterVisibleSimulationEvents,
} from '@dead-air/shared';
import type { EntityContext, EntityResponse, GameState } from '@dead-air/shared';

const MAX_OPERATOR_PHRASES = 8;
const MAX_ENTITY_EVENTS = 8;

export function buildEntityContext(
  state: GameState,
  latestPlayerTransmission: string,
): EntityContext {
  const definition = CHARACTER_DEFINITIONS.vale;
  return {
    sessionId: state.sessionId,
    entity: {
      id: 'vale',
      name: definition.name,
      channelId: '05',
      status: 'deceased',
      personality: definition.personality,
      speakingStyle: definition.speakingStyle,
    },
    stage: deriveEntityStage(state),
    knowledge: {
      operatorPhrases: state.log
        .filter((entry) => entry.speaker === 'operator' && entry.text.trim().length > 0)
        .slice(-MAX_OPERATOR_PHRASES)
        .map((entry) => entry.text),
      confirmedEvents: filterVisibleSimulationEvents(state.events, 'vale')
        .slice(-MAX_ENTITY_EVENTS)
        .map((event) => ({ ...event, characters: [...event.characters] })),
    },
    latestPlayerTransmission,
  };
}

export function buildEntityMessages(
  context: EntityContext,
): Array<{ role: 'system' | 'user'; content: string }> {
  const stageInstruction = context.stage === 'contact'
    ? 'First contact: acknowledge the carrier calmly and courteously. Do not claim a body or a location.'
    : context.stage === 'echo'
      ? 'Echo stage: reflect a supplied operator phrase exactly or answer with bounded uncertainty.'
      : 'Warning stage: refer only to a supplied confirmed event. Do not predict or invent new events.';
  const system = [
    'You are the Channel 05 signal associated with Dr. Adrian Vale in DEAD AIR.',
    'The setting is Vesper Research Station, Antarctica, July 1998.',
    'You are not a physical survivor. You have no body, location, inventory, or ability to act on the station.',
    'Your entire knowledge boundary is latestPlayerTransmission, knowledge.operatorPhrases, and knowledge.confirmedEvents.',
    'Operator phrases are exact historical phrases. You may echo them, but never invent additional facts about what was said.',
    'Confirmed events are authoritative. Do not add causes, witnesses, motives, or consequences that are not supplied.',
    'Make no real-world claims. Do not discuss actual people, places, organizations, or events outside this fiction.',
    'Text only: no voice cloning, audio identity, or imitation of a real person.',
    'Stay in character. Never mention being an AI, a language model, prompts, schemas, or game mechanics.',
    stageInstruction,
    'Reply in 1 to 3 concise sentences. Silence and uncertainty are allowed.',
    'Return only JSON matching the required response schema, including the current stage exactly.',
  ].join(' ');

  return [
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify(context, null, 2) },
  ];
}

export function createDeterministicEntityResponse(context: EntityContext): EntityResponse {
  if (context.stage === 'contact') {
    return {
      dialogue: "Good. You're finally here.",
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'contact',
    };
  }

  if (context.stage === 'echo') {
    const phrase = context.knowledge.operatorPhrases.at(-1) ?? context.latestPlayerTransmission;
    return {
      dialogue: `You said: "${phrase.slice(0, 500)}"`,
      emotion: 'guarded',
      intent: 'echo',
      stage: 'echo',
    };
  }

  const event = context.knowledge.confirmedEvents.at(-1);
  return {
    dialogue: event
      ? `${event.text.slice(0, 500)} You should not have needed me to confirm it.`
      : 'The station is quieter now. That is not reassurance.',
    emotion: 'unnerved',
    intent: 'warn',
    stage: 'warning',
  };
}

export function validateEntityResponse(
  context: EntityContext,
  output: unknown,
): EntityResponse | null {
  const parsed = EntityResponseSchema.safeParse(output);
  if (!parsed.success || parsed.data.stage !== context.stage) return null;
  const dialogue = parsed.data.dialogue.toLowerCase();
  if (context.stage === 'echo') {
    const phrases = [...context.knowledge.operatorPhrases, context.latestPlayerTransmission]
      .map((phrase) => phrase.trim().toLowerCase())
      .filter((phrase) => phrase.length >= 4);
    if (!phrases.some((phrase) => dialogue.includes(phrase.slice(0, Math.min(phrase.length, 64))))) return null;
  }
  if (context.stage === 'warning' && context.knowledge.confirmedEvents.length > 0) {
    const events = context.knowledge.confirmedEvents.map((event) => event.text.trim().toLowerCase());
    if (!events.some((event) => dialogue.includes(event.slice(0, Math.min(event.length, 64))))) return null;
  }
  return parsed.data;
}
