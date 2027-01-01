import type { Point2 } from './layout.js';
import type { RelayPowerState } from './Displays.js';

export type EncounterPhase =
  | 'idle'
  | 'contact'
  | 'promise'
  | 'promise-pending'
  | 'countdown'
  | 'blackout'
  | 'separation'
  | 'restored'
  | 'complete';

export type PromiseState = 'none' | 'made' | 'declined' | 'unconfirmed';
export type EncounterBranch = 'undecided' | 'returned' | 'continued';

export interface EncounterSnapshot {
  phase: EncounterPhase;
  promise: PromiseState;
  branch: EncounterBranch;
  power: RelayPowerState;
  shutterOpen: boolean;
  fifthRevealed: boolean;
  relaySynced: boolean;
  phoneUsed: boolean;
  objective: string;
}

export type EncounterEvent =
  | { type: 'line'; speaker: 'mercer' | 'system'; text: string }
  | { type: 'power'; state: RelayPowerState }
  | { type: 'shutter'; open: boolean }
  | { type: 'fifth-channel' }
  | { type: 'horror' }
  | { type: 'objective'; text: string };

const RADIO_POINT = { x: 3, z: 2 };

export class EncounterDirector {
  private phase: EncounterPhase = 'idle';
  private promise: PromiseState = 'none';
  private branch: EncounterBranch = 'undecided';
  private power: RelayPowerState = 'normal';
  private shutterOpen = false;
  private fifthRevealed = false;
  private relaySynced = false;
  private phoneUsed = false;
  private objective = 'Establish the Vesper link.';
  private phaseElapsed = 0;
  private events: EncounterEvent[] = [];

  get snapshot(): EncounterSnapshot {
    return {
      phase: this.phase,
      promise: this.promise,
      branch: this.branch,
      power: this.power,
      shutterOpen: this.shutterOpen,
      fifthRevealed: this.fifthRevealed,
      relaySynced: this.relaySynced,
      phoneUsed: this.phoneUsed,
      objective: this.objective,
    };
  }

  start(): void {
    if (this.phase !== 'idle') return;
    this.phase = 'contact';
    this.phaseElapsed = 0;
    this.objective = 'Answer Mercer on Channel 02.';
    this.events.push({ type: 'objective', text: this.objective });
  }

  requestPromise(): void {
    if (this.phase !== 'promise') return;
    this.phase = 'promise-pending';
    this.phaseElapsed = 0;
  }

  confirmPromise(made: boolean): void {
    if (this.phase !== 'promise' && this.phase !== 'promise-pending') return;
    this.promise = made ? 'made' : 'declined';
    this.phase = 'countdown';
    this.phaseElapsed = 0;
    this.objective = 'Remain available. Monitor the local relay feed.';
    this.events.push({ type: 'objective', text: this.objective });
  }

  restorePower(): boolean {
    if (this.phase !== 'blackout' && this.phase !== 'separation') return false;
    this.phase = 'restored';
    this.phaseElapsed = 0;
    this.power = 'restored';
    this.shutterOpen = true;
    this.relaySynced = false;
    this.objective = 'Return to the workstation and check all channels.';
    this.events.push(
      { type: 'power', state: 'restored' },
      { type: 'shutter', open: true },
      { type: 'line', speaker: 'system', text: 'RELAY FEED RESTORED // SHUTTER RELEASED' },
      { type: 'objective', text: this.objective },
    );
    return true;
  }

  confirmRelaySync(): void {
    if (this.phase === 'restored') this.relaySynced = true;
  }

  inspectPhone(): void {
    this.phoneUsed = true;
    this.events.push({
      type: 'line',
      speaker: 'system',
      text: this.phase === 'restored' || this.phase === 'complete'
        ? 'A faint fifth carrier bleeds through the receiver.'
        : 'The bunk telephone has no dial tone.',
    });
  }

  update(dt: number, position: Point2, atWorkstation: boolean): void {
    if (this.phase === 'idle') return;
    this.phaseElapsed += dt;

    if (this.phase === 'contact' && this.phaseElapsed >= 6) {
      this.phase = 'promise';
      this.phaseElapsed = 0;
      this.objective = 'Choose whether to promise you will stay available.';
      this.events.push(
        { type: 'line', speaker: 'mercer', text: 'Keep this channel open. If the relay trips, do not leave me talking to an empty room.' },
        { type: 'objective', text: this.objective },
      );
      return;
    }

    if (this.phase === 'promise' && this.phaseElapsed >= 14) {
      this.promise = 'declined';
      this.phase = 'countdown';
      this.phaseElapsed = 0;
      this.objective = 'Remain available. Monitor the local relay feed.';
      this.events.push({ type: 'objective', text: this.objective });
      return;
    }

    if (this.phase === 'promise-pending' && this.phaseElapsed >= 8) {
      this.promise = 'unconfirmed';
      this.phase = 'countdown';
      this.phaseElapsed = 0;
      this.objective = 'Remain available. Monitor the local relay feed.';
      this.events.push(
        { type: 'line', speaker: 'system', text: 'PROMISE NOT CONFIRMED // LINK CONTINUES' },
        { type: 'objective', text: this.objective },
      );
      return;
    }

    if (this.phase === 'countdown' && this.phaseElapsed >= 4.5) {
      this.phase = 'blackout';
      this.phaseElapsed = 0;
      this.power = 'failed';
      this.objective = 'Restore the local relay breaker in the electrical room.';
      this.events.push(
        { type: 'power', state: 'failed' },
        { type: 'line', speaker: 'system', text: 'LOCAL RELAY FEED LOST // RADIO BATTERY ACTIVE' },
        { type: 'objective', text: this.objective },
      );
      return;
    }

    if (this.phase === 'blackout' && this.phaseElapsed >= 2.2 && this.power !== 'emergency') {
      this.power = 'emergency';
      this.events.push({ type: 'power', state: 'emergency' });
    }

    if (this.phase === 'blackout' && position.z > 4.35) {
      this.phase = 'separation';
      this.phaseElapsed = 0;
      this.events.push(
        { type: 'horror' },
        { type: 'line', speaker: 'mercer', text: 'Control? Why did you leave the radio? I can still hear you breathing.' },
      );
      return;
    }

    if (this.phase === 'separation' && this.branch === 'undecided') {
      if (Math.hypot(position.x - RADIO_POINT.x, position.z - RADIO_POINT.z) < 1.6) {
        this.branch = 'returned';
        this.events.push({ type: 'line', speaker: 'mercer', text: 'Good. You came back. The breaker is in the electrical room.' });
      } else if (position.x > 9.4 && position.z > 6.3) {
        this.branch = 'continued';
        this.events.push({ type: 'line', speaker: 'mercer', text: 'Keep moving. The relay breaker is ahead of you.' });
      }
    }

    if (this.phase === 'restored' && atWorkstation && this.relaySynced) {
      this.phase = 'complete';
      this.fifthRevealed = true;
      this.objective = 'Channel 05 is receiving. Decide whether to answer.';
      this.events.push(
        { type: 'fifth-channel' },
        { type: 'line', speaker: 'system', text: 'CARRIER 05 DETECTED // VALE' },
        { type: 'objective', text: this.objective },
      );
    }
  }

  drainEvents(): EncounterEvent[] {
    const drained = this.events;
    this.events = [];
    return drained;
  }
}
