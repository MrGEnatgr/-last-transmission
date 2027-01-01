import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialState, toPublicGameState } from '@dead-air/shared';
import type { AudioDiagnostics } from '@dead-air/shared';
import { Telemetry } from './Telemetry.js';

const provider = { mode: 'mock' as const, model: null, label: 'MOCK ADAPTER — NOT STEP 5' };
const audioDiagnostics: AudioDiagnostics = {
  mode: 'mock',
  providerLabel: 'MOCK AUDIO — NOT STEPAUDIO',
  configured: false,
  models: { tts: 'mock-tts', asr: 'mock-asr', gen: 'mock-gen' },
  voices: { ward: 'Emily', mercer: 'Ethan', park: 'Elowen', sokolov: 'Edward', vale: 'Julian' },
  limits: { timeoutMs: 1000, allowGeneration: false },
  spend: { spentCny: 0, reservedCny: 0, maxRequestCny: 1, maxTotalCny: 1 },
  latency: {
    asr: { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 },
    tts: { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 },
    gen: { count: 0, p50Ms: 0, p95Ms: 0, lastMs: 0 },
  },
  cache: { entries: 0, maxEntries: 4 },
  capabilities: { asr: false, tts: true, ttsStream: true, gen: false },
};

describe('Telemetry', () => {
  it('shows M2 station systems, rescue state, events, and session diagnostics', () => {
    const state = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
    state.powerAllocation = { heating: true, medical: false, security: true, communications: false };
    state.generatorCapacity = 3;
    state.rescueSecondsRemaining = 125;
    state.extractionOpen = true;
    state.events.push({
      id: 'event-1',
      timestamp: state.startedAt,
      type: 'encounter',
      text: 'Mercer and Park crossed paths in Storage.',
      characters: ['mercer', 'park'],
    });
    state.usage.requests = 2;
    state.usage.audioFallbacks = 1;
    state.usage.audioLatencyMs = 250;
    state.usage.audioEstimatedCostCny = 0.001;

    const markup = renderToStaticMarkup(<Telemetry state={state} audioDiagnostics={audioDiagnostics} />);

    expect(markup).toContain('HEATING');
    expect(markup).toContain('MEDICAL');
    expect(markup).toContain('SECURITY');
    expect(markup).toContain('COMMUNICATIONS');
    expect(markup).toContain('2 / 3');
    expect(markup).toContain('02:05');
    expect(markup).toContain('EXTRACTION OPEN');
    expect(markup).toContain('Mercer and Park crossed paths');
    expect(markup).toContain('SESSION DIAGNOSTICS');
    expect(markup).toContain('AUDIO FALLBACKS');
    expect(markup).toContain('MOCK AUDIO — NOT STEPAUDIO');
    expect(markup).toContain('250 ms');
    expect(markup).toContain('¥0.0010');
  });
});
