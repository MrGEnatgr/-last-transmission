import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PublicGameState } from '@dead-air/shared';
import { IncidentReportPanel } from './IncidentReportPanel.js';

const state = {
  report: {
    generatedAt: 0,
    ending: 'successful',
    summary: 'All four survivors were extracted. The station remains sealed.',
    significantDecisions: [{
      timestamp: 0,
      survivorId: 'mercer',
      transcript: 'Evacuate.',
      action: { type: 'evacuate', target: 'emergency-shelter' },
      accepted: true,
      reason: 'Evacuation authorized.',
    }],
    survivorOutcomes: [{
      survivorId: 'mercer',
      name: 'Daniel Mercer',
      status: 'alive',
      evacuated: true,
      health: 88,
    }],
    timeline: [{
      id: 'event-1',
      timestamp: 0,
      type: 'ending',
      text: 'Incident concluded: successful.',
      characters: ['mercer'],
    }],
  },
} as unknown as PublicGameState;

describe('IncidentReportPanel', () => {
  it('renders the event-sourced outcome and significant decisions', () => {
    const markup = renderToStaticMarkup(<IncidentReportPanel state={state} onClose={() => undefined} />);

    expect(markup).toContain('INCIDENT REPORT');
    expect(markup).toContain('SUCCESSFUL');
    expect(markup).toContain('All four survivors were extracted');
    expect(markup).toContain('Evacuate.');
    expect(markup).toContain('Daniel Mercer');
    expect(markup).toContain('Incident concluded: successful.');
  });
});
