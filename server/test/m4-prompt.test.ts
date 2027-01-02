import { describe, expect, it } from 'vitest';
import { createInitialState, recordEvent } from '@dead-air/shared';
import type { ProviderInfo } from '@dead-air/shared';
import { buildCharacterContext } from '../src/ai/prompt.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };
const sessionId = '11111111-1111-4111-8111-111111111111';

describe('M4 survivor-visible prompt events', () => {
  it('filters private events before applying the recent-event bound', () => {
    const state = createInitialState(sessionId, provider);
    state.events = [];
    recordEvent(state, 'investigation', 'Mercer found the generator route.', ['mercer']);
    recordEvent(state, 'scenario', 'Act II // The station begins to come apart.', []);
    for (let index = 0; index < 6; index += 1) {
      recordEvent(state, 'private', `Ward private event ${index}.`, ['ward']);
    }

    const context = buildCharacterContext(state, 'mercer', 'Status.');
    const serialized = JSON.stringify(context);

    expect(context.environment.recentEvents.map((event) => event.text)).toEqual([
      'Mercer found the generator route.',
      'Act II // The station begins to come apart.',
    ]);
    expect(serialized).not.toContain('Ward private event');
  });

  it('includes global events and events naming the active survivor only', () => {
    const state = createInitialState(sessionId, provider);
    state.events = [];
    recordEvent(state, 'global', 'Extraction route is open.', []);
    recordEvent(state, 'shared', 'Mercer and Park crossed paths.', ['mercer', 'park']);
    recordEvent(state, 'private', 'Sokolov sealed the corridor.', ['sokolov']);

    const context = buildCharacterContext(state, 'mercer', 'Status.');

    expect(context.environment.recentEvents.map((event) => event.text)).toEqual([
      'Extraction route is open.',
      'Mercer and Park crossed paths.',
    ]);
  });
});
