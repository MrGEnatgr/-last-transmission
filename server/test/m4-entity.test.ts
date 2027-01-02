import { describe, expect, it } from 'vitest';
import { createInitialState, recordEvent } from '@dead-air/shared';
import type { ProviderInfo, Transmission } from '@dead-air/shared';
import {
  buildEntityContext,
  buildEntityMessages,
  createDeterministicEntityResponse,
  validateEntityResponse,
} from '../src/ai/entity.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };
const sessionId = '11111111-1111-4111-8111-111111111111';

function transmission(
  id: number,
  channelId: Transmission['channelId'],
  speaker: Transmission['speaker'],
  text: string,
  survivorId: Transmission['survivorId'] = null,
): Transmission {
  return {
    id: `tx-${id}`,
    timestamp: id,
    channelId,
    speaker,
    survivorId,
    text,
    emotion: null,
    intent: null,
  };
}

function entityState() {
  const state = createInitialState(sessionId, provider);
  state.flags.fifthSignal = true;
  state.survivors.vale.radioConnected = true;
  state.log = [
    transmission(1, '01', 'operator', 'Ward, keep the lab sealed.'),
    transmission(2, '01', 'survivor', 'That is not your decision.', 'ward'),
    transmission(3, '02', 'operator', 'Mercer, stay on the channel.'),
    transmission(4, '05', 'system', 'CARRIER 05 DETECTED'),
  ];
  state.transmissionSequence = 4;
  state.events = [];
  recordEvent(state, 'scenario', 'Act II // The station begins to come apart.', []);
  recordEvent(state, 'private', 'Ward authorized the unsafe experiment.', ['ward']);
  recordEvent(state, 'signal', 'Carrier 05 held for three seconds.', ['vale']);
  return state;
}

describe('M4 Channel 05 entity context', () => {
  it('limits knowledge to actual operator phrases and visible confirmed events', () => {
    const context = buildEntityContext(entityState(), 'Who is this?');
    const serialized = JSON.stringify(context);

    expect(context.knowledge.operatorPhrases).toEqual([
      'Ward, keep the lab sealed.',
      'Mercer, stay on the channel.',
    ]);
    expect(context.knowledge.confirmedEvents.map((event) => event.text)).toEqual([
      'Act II // The station begins to come apart.',
      'Carrier 05 held for three seconds.',
    ]);
    expect(serialized).toContain('Mercer, stay on the channel.');
    expect(serialized).toContain('Act II // The station begins to come apart.');
    expect(serialized).not.toContain('Ward authorized the unsafe experiment.');
    expect(serialized).not.toContain('That is not your decision.');
    expect(serialized).not.toContain('privateFacts');
    expect(serialized).not.toContain('memoryEntries');
    expect(serialized).not.toContain('relationships');
  });

  it('adds explicit lore and voice boundaries to the provider prompt', () => {
    const messages = buildEntityMessages(buildEntityContext(entityState(), 'Who is this?'));
    const system = messages.find((message) => message.role === 'system')?.content ?? '';

    expect(system).toContain('not a physical survivor');
    expect(system).toContain('no real-world claims');
    expect(system).toContain('no voice cloning');
    expect(system).toContain('operatorPhrases');
    expect(system).toContain('confirmedEvents');
  });

  it('uses deterministic staged fallback grounded in supplied knowledge', () => {
    const state = entityState();
    const contact = buildEntityContext(state, 'Who is this?');
    const first = createDeterministicEntityResponse(contact);
    expect(first).toEqual(createDeterministicEntityResponse(contact));
    expect(first.stage).toBe('contact');
    expect(first).not.toHaveProperty('action');

    state.log.push(transmission(5, '05', 'survivor', 'Good. You are finally here.', 'vale'));
    state.transmissionSequence = 5;
    const echo = buildEntityContext(state, 'Did you hear me?');
    const second = createDeterministicEntityResponse(echo);
    expect(second.stage).toBe('echo');
    expect(second.dialogue).toContain('Mercer, stay on the channel.');
  });

  it('rejects malformed or wrong-stage structured output', () => {
    const context = buildEntityContext(entityState(), 'Who is this?');
    expect(validateEntityResponse(context, {
      dialogue: 'Hello.',
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'contact',
      action: { type: 'wait', target: null },
    })).toBeNull();
    expect(validateEntityResponse(context, {
      dialogue: 'Hello.',
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'warning',
    })).toBeNull();
    expect(validateEntityResponse(context, {
      dialogue: 'Hello.',
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'contact',
    })).toEqual({
      dialogue: 'Hello.',
      emotion: 'calm',
      intent: 'acknowledge',
      stage: 'contact',
    });
  });

  it('rejects schema-valid dialogue that invents ungrounded events', () => {
    const state = entityState();
    state.log.push(transmission(5, '05', 'survivor', 'Good. You are finally here.', 'vale'));
    state.transmissionSequence = 5;
    const echo = buildEntityContext(state, 'Did you hear me?');
    expect(validateEntityResponse(echo, {
      dialogue: 'I restored the generator and opened the lab.',
      emotion: 'calm',
      intent: 'echo',
      stage: 'echo',
    })).toBeNull();
  });
});
