import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialState, toPublicGameState } from '@dead-air/shared';
import { FacilityMap } from './FacilityMap.js';

const provider = { mode: 'mock' as const, model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

describe('FacilityMap', () => {
  it('renders architectural rooms and the active survivor marker', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    const markup = renderToStaticMarkup(<FacilityMap state={state} />);

    expect(markup).toContain('data-room="generator"');
    expect(markup).toContain('Generator Room');
    expect(markup).toContain('data-survivor="mercer"');
  });

  it('shows a movement route while a survivor is in transit', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    state.survivors.mercer.movement = {
      from: 'storage',
      to: 'generator',
      path: ['storage', 'generator'],
      remainingSeconds: 4,
      totalSeconds: 6,
    };
    const markup = renderToStaticMarkup(<FacilityMap state={state} />);

    expect(markup).toContain('data-movement="mercer"');
    expect(markup).toContain('IN TRANSIT');
  });

  it('marks an open extraction route and removes evacuated survivors from the map', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    state.extractionOpen = true;
    state.survivors.mercer.evacuated = true;
    const markup = renderToStaticMarkup(<FacilityMap state={state} />);

    expect(markup).toContain('EXTRACTION OPEN');
    expect(markup).not.toContain('data-survivor="mercer"');
  });
});
