import type { HorrorSignals } from './HorrorDirector.js';
import type { EncounterPhase } from './EncounterDirector.js';

export interface HorrorSignalInput {
  phase: EncounterPhase;
  position: { x: number; z: number };
  yaw: number;
  seated: boolean;
  atWorkstation: boolean;
  speed: number;
  flashlight: boolean;
  electrical: HorrorSignals['electrical'];
  breakerOpen: boolean;
  doorVisible: boolean;
  windowVisible: boolean;
  chairVisible: boolean;
  criticalDialogue: boolean;
  radioReceiving: boolean;
  trust: number;
  stress: number;
  priorTransmission: string;
  paused: boolean;
}

export function horrorActForPhase(phase: EncounterPhase): number {
  if (phase === 'idle' || phase === 'contact' || phase === 'promise' || phase === 'promise-pending') return 1;
  if (phase === 'countdown' || phase === 'unstable' || phase === 'brownout' || phase === 'blackout') return 2;
  if (phase === 'separation') return 3;
  if (phase === 'restored') return 4;
  return 5;
}

export function isDirectionVisible(
  position: { x: number; z: number },
  target: { x: number; z: number },
  yaw: number,
): boolean {
  const dx = target.x - position.x;
  const dz = target.z - position.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.001) return false;
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  return (dx * forwardX + dz * forwardZ) / length > 0.45;
}

export class HorrorSignalTracker {
  private awaySeconds = 0;
  private darknessSeconds = 0;
  private ignoredSeconds = 0;
  private hesitationSeconds = 0;
  private repeatedChecks = 0;
  private transmissions = 0;
  private readonly inspected = new Set<string>();
  private lastInspected: string | null = null;

  update(dt: number, input: HorrorSignalInput): void {
    if (input.paused || !Number.isFinite(dt) || dt <= 0) return;
    this.awaySeconds = input.atWorkstation ? 0 : this.awaySeconds + dt;
    const dark = (input.electrical === 'blackout' || input.electrical === 'emergency') && !input.flashlight;
    this.darknessSeconds = dark ? this.darknessSeconds + dt : 0;
    this.ignoredSeconds += dt;
    this.hesitationSeconds = input.atWorkstation && !input.radioReceiving && input.speed < 0.1
      ? this.hesitationSeconds + dt
      : 0;
  }

  markTransmission(): void {
    this.transmissions += 1;
    this.ignoredSeconds = 0;
    this.hesitationSeconds = 0;
  }

  markInspected(id: string): void {
    if (this.lastInspected === id) this.repeatedChecks = Math.min(6, this.repeatedChecks + 1);
    this.lastInspected = id;
    if (id === 'logbook' || this.inspected.size < 8) this.inspected.add(id);
  }

  snapshot(input: HorrorSignalInput): HorrorSignals {
    return {
      act: horrorActForPhase(input.phase),
      position: { ...input.position },
      yaw: input.yaw,
      seated: input.seated,
      atWorkstation: input.atWorkstation,
      awaySeconds: this.awaySeconds,
      darknessSeconds: this.darknessSeconds,
      flashlight: input.flashlight,
      electrical: input.electrical,
      breakerOpen: input.breakerOpen,
      doorVisible: input.doorVisible,
      windowVisible: input.windowVisible,
      chairVisible: input.chairVisible,
      criticalDialogue: input.criticalDialogue,
      radioReceiving: input.radioReceiving,
      recentTransmissions: this.transmissions,
      ignoredSeconds: this.ignoredSeconds,
      trust: input.trust,
      stress: input.stress,
      hesitationSeconds: this.hesitationSeconds,
      repeatedChecks: this.repeatedChecks,
      movement: input.speed > 0.1 ? (input.atWorkstation ? 'returning' : 'walking') : 'still',
      inspectedObjects: [...this.inspected],
      priorTransmission: input.priorTransmission,
      paused: input.paused,
    };
  }

  reset(): void {
    this.awaySeconds = 0;
    this.darknessSeconds = 0;
    this.ignoredSeconds = 0;
    this.hesitationSeconds = 0;
    this.repeatedChecks = 0;
    this.transmissions = 0;
    this.inspected.clear();
    this.lastInspected = null;
  }
}
