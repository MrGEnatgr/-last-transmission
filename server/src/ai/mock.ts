import type { AiResponse, CharacterContext, EntityContext, EntityResponse, ProviderInfo, RoomId } from '@dead-air/shared';
import type { AiGenerateOptions, AiProvider } from './types.js';
import { createDeterministicEntityResponse } from './entity.js';

const ROOM_PHRASES: Array<{ pattern: RegExp; room: RoomId }> = [
  { pattern: /generator|power room/i, room: 'generator' },
  { pattern: /storage|supply/i, room: 'storage' },
  { pattern: /medical|med bay|infirmary/i, room: 'medical' },
  { pattern: /lab a|laboratory a/i, room: 'lab-a' },
  { pattern: /lab b|laboratory b/i, room: 'lab-b' },
  { pattern: /security/i, room: 'security' },
  { pattern: /comms|communications/i, room: 'communications' },
  { pattern: /shelter/i, room: 'emergency-shelter' },
  { pattern: /tunnel/i, room: 'maintenance-tunnel' },
  { pattern: /central|corridor/i, room: 'central-corridor' },
];

function response(overrides: Partial<AiResponse>): AiResponse {
  return {
    dialogue: 'Copy that. Give me a second to get my bearings.',
    emotion: 'anxious',
    intent: 'wait',
    action: { type: 'wait', target: null },
    trustDelta: 0,
    stressDelta: 1,
    memory: 'Operator made contact.',
    ...overrides,
  };
}

export class MockProvider implements AiProvider {
  readonly info: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

  async generateEntity(context: EntityContext, options: AiGenerateOptions = {}): Promise<EntityResponse> {
    const startedAt = performance.now();
    const result = createDeterministicEntityResponse(context);
    options.onUsage?.({
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostCny: 0,
      latencyMs: Math.round(performance.now() - startedAt),
      attempts: 1,
      costConfigured: false,
    });
    return result;
  }

  async generate(context: CharacterContext, options: AiGenerateOptions = {}): Promise<AiResponse> {
    const startedAt = performance.now();
    const result = this.respond(context);
    options.onUsage?.({
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostCny: 0,
      latencyMs: Math.round(performance.now() - startedAt),
      attempts: 1,
      costConfigured: false,
    });
    return result;
  }

  private respond(context: CharacterContext): AiResponse {
    if (context.character.id === 'vale') {
      const hasAnswered = context.recentConversation.some(
        (entry) => entry.speaker === 'survivor' && entry.survivorId === 'vale',
      );
      if (!hasAnswered) {
        return response({
          dialogue: "Good. You're finally here.",
          emotion: 'calm',
          intent: 'deceive',
          trustDelta: 0,
          stressDelta: 0,
          memory: 'The fifth signal answered the operator.',
        });
      }
      return response({
        dialogue: 'You are asking the same questions as the last operator. He did not enjoy the answer.',
        emotion: 'calm',
        intent: 'warn',
        trustDelta: -1,
        stressDelta: 2,
        memory: 'Vale implied there was a previous operator.',
      });
    }

    const transcript = context.latestPlayerTransmission.toLowerCase();
    const lastMemory = context.importantMemories.at(-1);
    const id = context.character.id;

    if (/remember|last time|already told/.test(transcript) && lastMemory) {
      const dialogue = id === 'ward'
        ? `I remember what was said. ${lastMemory} That does not authorize you to question my decisions.`
        : id === 'park'
          ? `I remember. ${lastMemory} I have been trying not to think about it.`
          : id === 'sokolov'
            ? `I remember. ${lastMemory} Memory is not evidence, but I have not forgotten.`
            : `You asked me to ${lastMemory.replace(/^Operator /i, '').replace(/\.$/, '')}. I have not forgotten.`;
      return response({
        dialogue,
        emotion: id === 'park' ? 'anxious' : 'guarded',
        intent: 'challenge',
        trustDelta: id === 'sokolov' ? 0 : 1,
        stressDelta: 0,
        memory: lastMemory,
      });
    }

    if (/thank|doing fine|good work|stay calm|you are okay|you're okay/.test(transcript)) {
      const dialogue = id === 'ward'
        ? 'Your concern is noted. Remain focused on the station.'
        : id === 'park'
          ? 'Okay. I can keep moving if you keep talking to me.'
          : id === 'sokolov'
            ? 'I do not need reassurance. I need reliable information.'
            : 'Yeah. Okay. I can keep moving if you keep talking to me.';
      return response({
        dialogue,
        emotion: 'calm',
        intent: 'reassure',
        trustDelta: id === 'park' ? 3 : id === 'sokolov' ? 1 : 2,
        stressDelta: id === 'park' ? -5 : -2,
        moraleDelta: id === 'park' ? 3 : 1,
        memory: 'Operator reassured the survivor.',
      });
    }

    if (/no,? wait|don't|do not|stop|never mind/.test(transcript)) {
      return response({
        dialogue: id === 'ward'
          ? 'You are contradicting yourself. I will not implement an ambiguous order.'
          : id === 'sokolov'
            ? 'Negative. Clarify the order before anyone moves.'
            : 'Hold on. You just told me to move. Which instruction am I following?',
        emotion: 'frustrated',
        intent: 'request_clarification',
        trustDelta: id === 'sokolov' ? -3 : -2,
        stressDelta: 4,
        memory: 'Operator gave a contradictory instruction.',
      });
    }

    if (id === 'ward' && /lab|vale|incident|experiment/.test(transcript)) {
      return response({
        dialogue: 'Containment remains my priority. The incident is classified; I will not speculate on an open channel.',
        emotion: 'guarded',
        intent: 'refuse',
        trustDelta: -1,
        stressDelta: 2,
        memory: 'Ward deflected a question about Laboratory B.',
      });
    }

    if (id === 'mercer' && /electrical|wiring|modif|network/.test(transcript)) {
      return response({
        dialogue: 'I found modifications in the electrical network. Nothing in the station schematics accounts for them.',
        emotion: 'unnerved',
        intent: 'warn',
        trustDelta: 1,
        stressDelta: 3,
        memory: 'Mercer reported undocumented electrical modifications.',
      });
    }

    if (id === 'park' && /adrian|died|death|saw|witness/.test(transcript)) {
      return response({
        dialogue: 'What I saw is inconsistent with the official account. The door was open, but the log says it was sealed.',
        emotion: 'afraid',
        intent: 'warn',
        trustDelta: 2,
        stressDelta: 5,
        memory: 'Naomi described a contradiction in Adrian’s death record.',
      });
    }

    if (id === 'sokolov' && /seal|lab b|ordered|order/.test(transcript)) {
      return response({
        dialogue: 'Ward ordered the Laboratory B seal. I executed the order; I do not know what she was afraid of.',
        emotion: 'guarded',
        intent: 'warn',
        trustDelta: 1,
        stressDelta: 1,
        memory: 'Viktor confirmed Ward ordered the Laboratory B seal.',
      });
    }

    if (/where|which way|what now|help|status/.test(transcript)) {
      const location = context.character.location?.replaceAll('-', ' ') ?? 'an unregistered room';
      const dialogue = id === 'ward'
        ? `I am in ${location}. Containment is holding, but not indefinitely. Give me a verified priority.`
        : id === 'park'
          ? `I am in ${location}. I can hear something in the walls. What should I do?`
          : id === 'sokolov'
            ? `I am in ${location}. State your instruction and its basis.`
            : `I am in ${location}. I need one clear instruction.`;
      return response({
        dialogue,
        emotion: id === 'park' ? 'anxious' : id === 'sokolov' ? 'guarded' : 'confused',
        intent: 'request_clarification',
        trustDelta: 0,
        stressDelta: 2,
        memory: `${context.character.name} asked for a clear instruction.`,
      });
    }

    if (/restore|restart|fix.*power|power.*fix|bring.*power/.test(transcript)) {
      if (context.character.location === 'generator') {
        return response({
          dialogue: id === 'ward'
            ? 'Resetting the main breaker. Do not release Laboratory B without my authorization.'
            : 'Resetting the main breaker now. If the lab seal releases, do not open it.',
          emotion: 'calm',
          intent: 'follow',
          action: { type: 'restore_power', target: 'generator' },
          trustDelta: 1,
          stressDelta: 3,
          memory: 'Operator ordered generator restoration.',
        });
      }
      const move = context.availableActions.find((action) => action.type === 'move' && action.target === 'generator');
      if (move) {
        return response({
          dialogue: id === 'park'
            ? 'I can reach the generator, but I am scared. Tell me the route is clear.'
            : id === 'sokolov'
              ? 'The generator is reachable. I will verify the route before committing.'
              : 'I can reach the generator from here. Keep this channel open.',
          emotion: 'anxious',
          intent: 'follow',
          action: { type: 'move', target: 'generator' },
          trustDelta: 1,
          stressDelta: 2,
          fearDelta: id === 'park' ? 4 : 1,
          memory: 'Operator sent the survivor to restore generator power.',
        });
      }
    }

    if (/evacuat|extract|rescue|get out/.test(transcript)) {
      const action = context.availableActions.find((candidate) => candidate.type === 'evacuate');
      if (action) {
        return response({
          dialogue: 'Copy. I am at extraction. Do not close the channel until I am clear.',
          emotion: 'relieved',
          intent: 'follow',
          action: { type: 'evacuate', target: action.target },
          trustDelta: 2,
          stressDelta: -5,
          moraleDelta: 4,
          memory: 'Operator ordered evacuation.',
        });
      }
      return response({
        dialogue: 'Extraction is not open here. I need a reachable route and a rescue window.',
        emotion: 'frustrated',
        intent: 'refuse',
        trustDelta: -1,
        stressDelta: 3,
        memory: 'Operator proposed an unavailable evacuation.',
      });
    }

    if (/shelter|hide|get warm|warmth/.test(transcript)) {
      const action = context.availableActions.find((candidate) => candidate.type === 'shelter');
      if (action) {
        return response({
          dialogue: 'Understood. I am moving into the emergency shelter.',
          emotion: 'anxious',
          intent: 'follow',
          action: { type: 'shelter', target: action.target },
          trustDelta: 1,
          stressDelta: -2,
          memory: 'Operator sent the survivor to shelter.',
        });
      }
    }

    if (/allocate|route|divert|power to|heat|medical power|security power|comms power|communications power/.test(transcript)) {
      const system = /heat/.test(transcript)
        ? 'heating'
        : /medical|med bay/.test(transcript)
          ? 'medical'
          : /security/.test(transcript)
            ? 'security'
            : /comms|communications/.test(transcript)
              ? 'communications'
              : null;
      const action = context.availableActions.find(
        (candidate) => candidate.type === 'allocate_power' && (!system || candidate.target === system),
      );
      if (action) {
        return response({
          dialogue: `Copy. Rerouting power ${system ? `for ${system}` : 'as requested'}. Watch the reserve.`,
          emotion: 'calm',
          intent: 'follow',
          action: { type: 'allocate_power', target: action.target },
          trustDelta: 1,
          stressDelta: 1,
          memory: `Operator allocated power to ${action.target}.`,
        });
      }
      return response({
        dialogue: 'I cannot change that allocation from here, or the reserve cannot support it.',
        emotion: 'frustrated',
        intent: 'refuse',
        trustDelta: -1,
        stressDelta: 2,
        memory: 'Operator proposed an unavailable power allocation.',
      });
    }

    if (/upgrade|generator capacity|more systems/.test(transcript)) {
      const action = context.availableActions.find((candidate) => candidate.type === 'upgrade_generator');
      if (action) {
        return response({
          dialogue: 'I can increase generator capacity. It will take a minute.',
          emotion: 'calm',
          intent: 'follow',
          action: { type: 'upgrade_generator', target: action.target },
          trustDelta: 1,
          stressDelta: 2,
          memory: 'Operator ordered a generator capacity upgrade.',
        });
      }
    }

    if (/treat|patch|bandage|help (park|mercer|ward|sokolov)|medical help/.test(transcript)) {
      const target = /park/.test(transcript)
        ? 'park'
        : /mercer/.test(transcript)
          ? 'mercer'
          : /ward/.test(transcript)
            ? 'ward'
            : /sokolov/.test(transcript)
              ? 'sokolov'
              : 'self';
      const action = context.availableActions.find(
        (candidate) => candidate.type === 'treat' && candidate.target === target,
      );
      if (action) {
        return response({
          dialogue: `Copy. Treating ${target === 'self' ? 'my injuries' : target}.`,
          emotion: 'calm',
          intent: 'follow',
          action: { type: 'treat', target: action.target },
          trustDelta: 2,
          stressDelta: -1,
          memory: `Operator ordered treatment for ${target}.`,
        });
      }
    }

    if (/open|release|unseal/.test(transcript) && /lab|door|seal/.test(transcript)) {
      const action = context.availableActions.find((candidate) => candidate.type === 'open_door');
      if (action) {
        return response({
          dialogue: 'Releasing the Laboratory B seal now.',
          emotion: 'guarded',
          intent: 'follow',
          action: { type: 'open_door', target: action.target },
          trustDelta: 1,
          stressDelta: 3,
          memory: 'Operator ordered the Laboratory B seal released.',
        });
      }
    }

    const requestedRoom = ROOM_PHRASES.find(({ pattern }) => pattern.test(transcript))?.room;
    if (requestedRoom && /go|move|head|get|reach|enter|walk|run/.test(transcript)) {
      const move = context.availableActions.find(
        (action) => action.type === 'move' && action.target === requestedRoom,
      );
      if (move) {
        return response({
          dialogue: id === 'ward'
            ? `Understood. I will proceed to ${requestedRoom.replaceAll('-', ' ')}.`
            : id === 'park'
              ? `Okay. Moving to ${requestedRoom.replaceAll('-', ' ')}. Please stay on this channel.`
              : id === 'sokolov'
                ? `I will move to ${requestedRoom.replaceAll('-', ' ')}. I will assess the risk on arrival.`
                : `Copy. Moving to ${requestedRoom.replaceAll('-', ' ')} now.`,
          emotion: 'anxious',
          intent: 'follow',
          action: { type: 'move', target: requestedRoom },
          trustDelta: 1,
          stressDelta: 2,
          memory: `Operator sent ${context.character.name} to ${requestedRoom.replaceAll('-', ' ')}.`,
        });
      }
      return response({
        dialogue: `I cannot reach ${requestedRoom.replaceAll('-', ' ')} from ${context.character.location?.replaceAll('-', ' ') ?? 'here'}. Give me a route that exists.`,
        emotion: 'frustrated',
        intent: 'refuse',
        trustDelta: -1,
        stressDelta: 3,
        memory: `Operator proposed an impossible route to ${requestedRoom.replaceAll('-', ' ')}.`,
      });
    }

    if (lastMemory) {
      return response({
        dialogue: id === 'ward'
          ? `Your instruction is logged. I am still in ${context.character.location?.replaceAll('-', ' ') ?? 'the station'}.`
          : `I heard you. I am still in ${context.character.location?.replaceAll('-', ' ') ?? 'the station'}. What do you need me to do next?`,
        emotion: context.character.emotion,
        intent: 'wait',
        trustDelta: 0,
        stressDelta: 1,
        memory: lastMemory,
      });
    }

    return response({
      dialogue: id === 'ward'
        ? `Control, I am in ${context.character.location?.replaceAll('-', ' ') ?? 'the station'}. The station is failing. Give me a verified priority.`
        : id === 'park'
          ? `Control, I am in ${context.character.location?.replaceAll('-', ' ') ?? 'the station'}. The heat is failing. Tell me where to go.`
          : id === 'sokolov'
            ? `Control, I am in ${context.character.location?.replaceAll('-', ' ') ?? 'the station'}. State your authority and objective.`
            : `Control, I am in ${context.character.location?.replaceAll('-', ' ') ?? 'the station'}. The heat is failing. Tell me where to go.`,
      emotion: id === 'park' ? 'afraid' : id === 'sokolov' ? 'guarded' : 'afraid',
      intent: 'request_clarification',
      trustDelta: 0,
      stressDelta: 2,
      memory: `${context.character.name} reported the station emergency.`,
    });
  }
}
