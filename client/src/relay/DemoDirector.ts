import type { ChannelId, ProviderInfo } from '@dead-air/shared';
import type { EncounterPhase, FinalDecision } from './EncounterDirector.js';
import type { RelayPowerState } from './Displays.js';

export interface DemoSignals {
  started: boolean;
  paused: boolean;
  workstation: boolean;
  phase: EncounterPhase;
  power: RelayPowerState;
  breakerOpen: boolean;
  circuitProgress: number;
  fifthRevealed: boolean;
  finalDecision: FinalDecision;
  selectedChannel: ChannelId;
  transmissionCount: number;
  providerMode: ProviderInfo['mode'];
  providerLabel: string;
}

export interface DemoSnapshot {
  stepIndex: number;
  title: string;
  instruction: string;
  target: string;
  completed: boolean;
  elapsedSeconds: number;
  providerMode: ProviderInfo['mode'];
  providerLabel: string;
}

interface DemoStep {
  title: string;
  instruction: string;
  target: string;
  complete: (signals: DemoSignals) => boolean;
}

const STEPS: DemoStep[] = [
  {
    title: 'ENTER THE ROOM',
    instruction: 'Approach the workstation and press E to sit. Establish the storm and the room.',
    target: '0:00–0:40',
    complete: (s) => s.workstation,
  },
  {
    title: 'ESTABLISH CONTACT',
    instruction: 'On Channel 02, hold SPACE and speak naturally. Ask what Mercer remembers.',
    target: '0:40–1:30',
    complete: (s) => s.selectedChannel === '02' && s.transmissionCount >= 1,
  },
  {
    title: 'LEAVE THE WORKSTATION',
    instruction: 'Let the relay fail. Stand, take the flashlight, and open the breaker cabinet.',
    target: '1:30–2:20',
    complete: (s) => (s.phase === 'blackout' || s.phase === 'separation') && s.breakerOpen,
  },
  {
    title: 'RESTORE THE CIRCUITS',
    instruction: 'Reset MAIN, RADIO, HEAT and LIGHTS in order. Listen for the encounter behind you.',
    target: '2:20–3:00',
    complete: (s) => s.phase === 'restored' && s.circuitProgress >= 4,
  },
  {
    title: 'RETURN TO THE WORKSTATION',
    instruction: 'Sit down and check the channels. Channel 05 will reference the real conversation.',
    target: '3:00–4:00',
    complete: (s) => s.fifthRevealed && s.workstation,
  },
  {
    title: 'MAKE THE DECISION',
    instruction: 'Select Channel 05, ask a question, then choose whether to answer or cut the carrier.',
    target: '4:00–5:00',
    complete: (s) => s.finalDecision !== 'undecided',
  },
  {
    title: 'CONCLUSION',
    instruction: 'Read the earned epilogue. Restart the shift if the presenter wants another run.',
    target: '5:00–6:00',
    complete: () => true,
  },
];

export class DemoDirector {
  private elapsedSeconds = 0;
  private lastSignals: DemoSignals | null = null;
  private completedSteps: boolean[] = STEPS.map(() => false);

  update(dt: number, signals: DemoSignals): DemoSnapshot {
    this.lastSignals = signals;
    if (!signals.paused && Number.isFinite(dt) && dt > 0) this.elapsedSeconds += Math.min(dt, 0.5);
    for (let index = 0; index < STEPS.length; index += 1) {
      if (STEPS[index].complete(signals)) this.completedSteps[index] = true;
    }
    const completed = this.completedSteps.every(Boolean);
    const stepIndex = completed ? STEPS.length - 1 : this.firstIncompleteStep();
    const step = STEPS[Math.min(stepIndex, STEPS.length - 1)];
    return {
      stepIndex,
      title: step.title,
      instruction: step.instruction,
      target: step.target,
      completed,
      elapsedSeconds: this.elapsedSeconds,
      providerMode: signals.providerMode,
      providerLabel: signals.providerLabel,
    };
  }

  snapshot(): DemoSnapshot {
    const signals = this.lastSignals;
    if (!signals) {
      return {
        stepIndex: 0,
        title: STEPS[0].title,
        instruction: STEPS[0].instruction,
        target: STEPS[0].target,
        completed: false,
        elapsedSeconds: this.elapsedSeconds,
        providerMode: 'mock',
        providerLabel: 'CONNECTING',
      };
    }
    return this.update(0, signals);
  }

  reset(): void {
    this.elapsedSeconds = 0;
    this.lastSignals = null;
    this.completedSteps = STEPS.map(() => false);
  }

  private firstIncompleteStep(): number {
    for (let index = 0; index < STEPS.length; index += 1) {
      if (!this.completedSteps[index]) return index;
    }
    return STEPS.length;
  }
}
