import { describe, expect, it } from 'vitest';
import { CircuitPanel } from './CircuitPanel.js';

describe('CircuitPanel', () => {
  it('restores only in the authored MAIN RADIO HEAT LIGHTS order', () => {
    const panel = new CircuitPanel();
    expect(panel.toggle('RADIO')).toBe(false);
    expect(panel.get('RADIO')).toBe('trip');
    expect(panel.toggle('MAIN')).toBe(false);
    expect(panel.toggle('RADIO')).toBe(false);
    expect(panel.toggle('HEAT')).toBe(false);
    expect(panel.toggle('LIGHTS')).toBe(true);
    expect(panel.allOn()).toBe(true);
  });

  it('resets the sequence after an incorrect switch without hiding state', () => {
    const panel = new CircuitPanel();
    panel.toggle('MAIN');
    panel.toggle('HEAT');
    expect(panel.get('MAIN')).toBe('trip');
    expect(panel.get('HEAT')).toBe('trip');
    expect(panel.progress).toBe(0);
  });

  it('supports independent off on and tripped states', () => {
    const panel = new CircuitPanel();
    panel.set('MAIN', 'off');
    expect(panel.get('MAIN')).toBe('off');
    panel.set('MAIN', 'on');
    expect(panel.get('MAIN')).toBe('on');
    panel.tripAll();
    expect(panel.allOn()).toBe(false);
  });
});
