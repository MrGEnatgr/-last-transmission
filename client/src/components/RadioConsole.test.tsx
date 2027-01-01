import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialState, toPublicGameState } from '@dead-air/shared';
import { RadioConsole } from './RadioConsole.js';

const provider = { mode: 'mock' as const, model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

describe('RadioConsole', () => {
  it('shows deterministic feedback when the simulation rejects an action', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    const controller = {
      phase: 'idle',
      transcript: '',
      error: null,
      start: vi.fn(),
      stop: vi.fn(),
      submitText: vi.fn(),
      reset: vi.fn(),
      resetError: vi.fn(),
    };
    const markup = renderToStaticMarkup(
      <RadioConsole
        state={state}
        selectedChannel="02"
        latestTransmission={null}
        controller={controller as never}
        receiving={false}
        busy={false}
        error={null}
        actionResult={{
          accepted: false,
          reason: 'Destination is not connected to the current room.',
          action: { type: 'move', target: 'medical' },
        }}
        onClearError={vi.fn()}
      />,
    );

    expect(markup).toContain('ACTION REJECTED');
    expect(markup).toContain('Destination is not connected');
  });
});
