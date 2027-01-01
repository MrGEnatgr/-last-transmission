import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialState, toPublicGameState } from '@dead-air/shared';
import { ChannelSelector } from './ChannelSelector.js';

const provider = { mode: 'mock' as const, model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

describe('ChannelSelector', () => {
  it('shows four survivor channels before the fifth signal appears', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    const markup = renderToStaticMarkup(
      <ChannelSelector state={state} selectedChannel="02" onSelect={vi.fn()} />,
    );

    expect(markup).toContain('data-channel="01"');
    expect(markup).toContain('data-channel="02"');
    expect(markup).toContain('data-channel="03"');
    expect(markup).toContain('data-channel="04"');
    expect(markup).not.toContain('data-channel="05"');
  });

  it('reveals channel five only after first contact', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    state.flags.fifthSignal = true;
    state.survivors.vale.radioConnected = true;
    const markup = renderToStaticMarkup(
      <ChannelSelector state={state} selectedChannel="02" onSelect={vi.fn()} />,
    );

    expect(markup).toContain('data-channel="05"');
    expect(markup).toContain('UNKNOWN');
  });

  it('shows the selected survivor objective and disables channels without a carrier', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    const markup = renderToStaticMarkup(
      <ChannelSelector state={state} selectedChannel="02" onSelect={vi.fn()} />,
    );

    expect(markup).toContain('Reach the generator');
    expect(markup).toContain('NO CARRIER');
    expect(markup).toMatch(/data-channel="01"[^>]*disabled/);
  });
});
