import { describe, expect, it } from 'vitest';
import type { CharacterContext } from '@dead-air/shared';
import { MockProvider } from '../src/ai/mock.js';

function mercerContext(transcript: string, memories: string[] = []): CharacterContext {
  return {
    character: {
      id: 'mercer',
      name: 'Daniel Mercer',
      channelId: '02',
      personality: 'Practical and frightened.',
      speakingStyle: 'Short, plain sentences.',
      location: 'storage',
      health: 88,
      stress: 58,
      trust: 50,
      emotion: 'afraid',
      status: 'alive',
    },
    knownFacts: ['Emergency heating is failing.', 'The generator room is beside storage.'],
    privateFacts: [],
    recentConversation: [],
    importantMemories: memories,
    availableActions: [
      { type: 'move', target: 'generator', description: 'Move to Generator Room.' },
      { type: 'move', target: 'central-corridor', description: 'Move to Central Corridor.' },
    ],
    environment: {
      elapsedSeconds: 0,
      emergencyPower: 68,
      generatorOnline: false,
      stationTemperature: -18,
      adjacentRooms: ['generator', 'central-corridor'],
      roomHazards: ['electrical'],
      narrativeStage: 'opening',
    },
    latestPlayerTransmission: transcript,
  };
}

describe('MockProvider', () => {
  it('labels itself as mock and proposes a valid generator move', async () => {
    const provider = new MockProvider();
    const response = await provider.generate(mercerContext('Go to the generator.'));

    expect(provider.info).toEqual({ mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' });
    expect(response.action).toEqual({ type: 'move', target: 'generator' });
    expect(response.dialogue.toLowerCase()).toContain('generator');
  });

  it('responds to reassurance and remembers prior instructions', async () => {
    const provider = new MockProvider();
    const reassured = await provider.generate(mercerContext('You are doing fine. Keep moving.'));
    expect(reassured.trustDelta).toBeGreaterThan(0);

    const memory = await provider.generate(
      mercerContext('What do you remember?', ['Operator sent Mercer to the generator.']),
    );
    expect(memory.dialogue.toLowerCase()).toContain('generator');
  });

  it('uses the fifth-signal teaser without claiming a physical location', async () => {
    const provider = new MockProvider();
    const context = mercerContext('Who is this?');
    context.character = {
      ...context.character,
      id: 'vale',
      name: 'Dr. Adrian Vale',
      channelId: '05',
      location: null,
      status: 'deceased',
      emotion: 'calm',
      personality: 'Calm, polite, unnaturally composed.',
      speakingStyle: 'Measured and unsettlingly certain.',
    };
    context.environment.narrativeStage = 'fifth-signal';
    context.latestPlayerTransmission = 'Who is this?';

    const response = await provider.generate(context);
    expect(response.dialogue).toBe("Good. You're finally here.");
    expect(response.action).toEqual({ type: 'wait', target: null });
  });

  it('uses contextual survival actions only when they are available', async () => {
    const provider = new MockProvider();
    const context = mercerContext('Route power to medical and treat Park.');
    context.character.location = 'generator';
    context.availableActions.push(
      { type: 'allocate_power', target: 'medical', description: 'Route power to Medical Bay.' },
      { type: 'treat', target: 'park', description: 'Treat Park.' },
    );

    const response = await provider.generate(context);
    expect(response.action.type).toBe('allocate_power');
    expect(response.action.target).toBe('medical');
  });
});
