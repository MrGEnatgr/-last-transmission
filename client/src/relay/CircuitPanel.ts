export const CIRCUIT_ORDER = ['MAIN', 'RADIO', 'HEAT', 'LIGHTS'] as const;
export type CircuitId = typeof CIRCUIT_ORDER[number];
export type CircuitState = 'off' | 'on' | 'trip';

export class CircuitPanel {
  private states: Record<CircuitId, CircuitState> = { MAIN: 'trip', RADIO: 'trip', HEAT: 'trip', LIGHTS: 'trip' };
  private sequence = 0;

  get progress(): number { return this.sequence; }

  reset(): void { this.tripAll(); }

  get(id: CircuitId): CircuitState { return this.states[id]; }

  set(id: CircuitId, state: CircuitState): void {
    this.states[id] = state;
  }

  toggle(id: CircuitId): boolean {
    if (this.states[id] === 'on') {
      this.states[id] = 'off';
      this.sequence = CIRCUIT_ORDER.findIndex((circuit) => circuit === id);
      return false;
    }
    if (id !== CIRCUIT_ORDER[this.sequence]) {
      this.tripAll();
      return false;
    }
    this.states[id] = 'on';
    this.sequence += 1;
    return this.allOn();
  }

  tripAll(): void {
    for (const id of CIRCUIT_ORDER) this.states[id] = 'trip';
    this.sequence = 0;
  }

  allOn(): boolean {
    return CIRCUIT_ORDER.every((id) => this.states[id] === 'on');
  }
}
