import { RELAY_LAYOUT, type Point2 } from './layout.js';
import type { RelayPowerState } from './Displays.js';

export type EncounterPhase =
  | 'idle'
  | 'contact'
  | 'promise'
  | 'promise-pending'
  | 'countdown'
  | 'unstable'
  | 'brownout'
  | 'blackout'
  | 'separation'
  | 'restored'
  | 'complete';

export type PromiseState = 'none' | 'made' | 'declined' | 'unconfirmed';
export type EncounterBranch = 'undecided' | 'returned' | 'continued';
export type FinalChoice = 'answer-vale' | 'cut-carrier';
export type FinalDecision = 'undecided' | FinalChoice;
export type NarrativeConsequence =
  | 'promise-kept'
  | 'promise-declined'
  | 'returned'
  | 'continued'
  | 'power-restored'
  | 'entity-contact'
  | 'other-operator'
  | 'wrong-number-evidence'
  | 'looked-behind'
  | 'refused-look';

export interface OperatorLogEntry {
  id: string;
  text: string;
}

export interface EncounterSnapshot {
  phase: EncounterPhase;
  promise: PromiseState;
  branch: EncounterBranch;
  power: RelayPowerState;
  shutterOpen: boolean;
  fifthRevealed: boolean;
  relaySynced: boolean;
  phoneUsed: boolean;
  operatorLogInspected?: boolean;
  finalDecision?: FinalDecision;
  objective: string;
  consequences: NarrativeConsequence[];
  endingTitle: string;
  endingText: string;
}

export type EncounterEvent =
  | { type: 'line'; speaker: 'mercer' | 'system'; text: string }
  | { type: 'power'; state: RelayPowerState }
  | { type: 'shutter'; open: boolean }
  | { type: 'fifth-channel' }
  | { type: 'horror'; source?: 'separation' | 'operator-log' | 'decision' }
  | { type: 'decision'; outcome: FinalChoice }
  | { type: 'objective'; text: string };

const RADIO_POINT = RELAY_LAYOUT.points.radio;
const BREAKER_POINT = RELAY_LAYOUT.points.breaker;
const SEPARATION_Z = (BREAKER_POINT.z + RELAY_LAYOUT.points.airlock.z) / 2;
const BRANCH_RADIUS = 1.6;
const OPERATOR_LOG: readonly OperatorLogEntry[] = [
  { id: '01', text: 'DAY 01 // 23:40 — Mercer asked me to keep Channel 02 open.' },
  { id: '02', text: 'DAY 01 // 23:46 — Local feed lost. Breaker reset. Shutter released.' },
  { id: '03', text: 'DAY 01 // 23:51 — Bunk telephone carried a fifth signal. No roster entry for Vale.' },
  { id: '04', text: 'DAY 02 // 00:00 — If the station answers before I do, cut the carrier.' },
];

export class EncounterDirector {
  private phase: EncounterPhase = 'idle';
  private promise: PromiseState = 'none';
  private branch: EncounterBranch = 'undecided';
  private power: RelayPowerState = 'normal';
  private shutterOpen = false;
  private fifthRevealed = false;
  private relaySynced = false;
  private phoneUsed = false;
  private operatorLogInspected = false;
  private finalDecision: FinalDecision = 'undecided';
  private objective = 'Establish the Vesper link.';
  private consequences = new Set<NarrativeConsequence>();
  private endingTitle = '';
  private endingText = '';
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
      operatorLogInspected: this.operatorLogInspected,
      finalDecision: this.finalDecision,
      objective: this.objective,
      consequences: [...this.consequences],
      endingTitle: this.endingTitle,
      endingText: this.endingText,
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
    this.consequences.add(made ? 'promise-kept' : 'promise-declined');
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
    this.consequences.add('power-restored');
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

  inspectOperatorLog(): readonly OperatorLogEntry[] {
    if (this.phase !== 'restored' && this.phase !== 'complete') return [];
    if (!this.operatorLogInspected) {
      this.operatorLogInspected = true;
      this.consequences.add('other-operator');
      this.events.push(
        { type: 'horror', source: 'operator-log' },
        { type: 'line', speaker: 'system', text: 'OPERATOR LOG // THE FINAL ENTRY IS DATED TOMORROW.' },
      );
    }
    return OPERATOR_LOG.map((entry) => ({ ...entry }));
  }

  discoverFifthSignal(atWorkstation: boolean): boolean {
    if (this.fifthRevealed) return true;
    if (this.phase !== 'restored' || !this.relaySynced || !atWorkstation) return false;
    this.phase = 'complete';
    this.phaseElapsed = 0;
    this.fifthRevealed = true;
    this.objective = 'Channel 05 is receiving. Decide whether to answer.';
    this.events.push(
      { type: 'fifth-channel' },
      { type: 'line', speaker: 'system', text: 'CARRIER 05 DETECTED // VALE' },
      { type: 'objective', text: this.objective },
    );
    return true;
  }

  chooseFinalOutcome(outcome: FinalChoice): boolean {
    if (this.phase !== 'complete' || !this.fifthRevealed || this.finalDecision !== 'undecided') return false;
    if (outcome !== 'answer-vale' && outcome !== 'cut-carrier') return false;
    this.finalDecision = outcome;
    const answered = outcome === 'answer-vale';
    this.objective = answered
      ? 'Carrier 05 answered. Keep the relay open.'
      : 'Carrier 05 cut. Keep Mercer on Channel 02.';
    const ending = this.endingFor(outcome);
    this.endingTitle = ending.title;
    this.endingText = ending.text;
    const defaultEnding = answered
      ? ending.title === 'THE STATION KEEPS LISTENING'
      : ending.title === 'SILENCE ON CHANNEL 02';
    const eventText = defaultEnding
      ? answered
        ? 'You answer Vale. The carrier steadies; the station keeps listening.'
        : 'You cut Carrier 05. Mercer returns on Channel 02; the station falls silent.'
      : ending.text;
    this.events.push(
      { type: 'horror', source: 'decision' },
      { type: 'decision', outcome },
      {
        type: 'line',
        speaker: 'system',
        text: eventText,
      },
      { type: 'objective', text: this.objective },
    );
    return true;
  }

  recordConsequence(consequence: NarrativeConsequence): void {
    if (this.phase !== 'idle') this.consequences.add(consequence);
  }

  clearConsequences(): void {
    this.consequences.clear();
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

    if (this.phase === 'promise' && this.phaseElapsed >= 45) {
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

    if (this.phase === 'countdown' && this.phaseElapsed >= 1.5) {
      this.phase = 'unstable';
      this.phaseElapsed = 0;
      this.power = 'unstable';
      this.objective = 'The fluorescent ballast is struggling. Stay near the radio.';
      this.events.push(
        { type: 'power', state: 'unstable' },
        { type: 'line', speaker: 'system', text: 'LOCAL VOLTAGE UNSTABLE // BALLAST ARCS' },
        { type: 'objective', text: this.objective },
      );
      return;
    }

    if (this.phase === 'unstable' && this.phaseElapsed >= 1.5) {
      this.phase = 'brownout';
      this.phaseElapsed = 0;
      this.power = 'brownout';
      this.events.push(
        { type: 'power', state: 'brownout' },
        { type: 'line', speaker: 'system', text: 'ONE TUBE FAILING // RESERVE VOLTAGE LOW' },
      );
      return;
    }

    if (this.phase === 'brownout' && this.phaseElapsed >= 1.5) {
      this.phase = 'blackout';
      this.phaseElapsed = 0;
      this.power = 'blackout';
      this.objective = 'Restore the local relay breaker in the electrical room.';
      this.events.push(
        { type: 'power', state: 'blackout' },
        { type: 'line', speaker: 'system', text: 'LOCAL RELAY FEED LOST // RADIO BATTERY ACTIVE' },
        { type: 'objective', text: this.objective },
      );
      return;
    }

    if (this.phase === 'blackout' && this.phaseElapsed >= 2.2 && this.power !== 'emergency') {
      this.power = 'emergency';
      this.events.push({ type: 'power', state: 'emergency' });
    }

    if (this.phase === 'blackout' && position.z > SEPARATION_Z) {
      this.phase = 'separation';
      this.phaseElapsed = 0;
      this.events.push(
        { type: 'horror' },
        { type: 'line', speaker: 'mercer', text: 'Control? Why did you leave the radio? I can still hear you breathing.' },
      );
      return;
    }

    if (this.phase === 'separation' && this.branch === 'undecided') {
      if (Math.hypot(position.x - RADIO_POINT.x, position.z - RADIO_POINT.z) < BRANCH_RADIUS) {
        this.branch = 'returned';
        this.consequences.add('returned');
        this.events.push({ type: 'line', speaker: 'mercer', text: 'Good. You came back. The breaker is in the electrical room.' });
      } else if (Math.hypot(position.x - BREAKER_POINT.x, position.z - BREAKER_POINT.z) < BRANCH_RADIUS) {
        this.branch = 'continued';
        this.consequences.add('continued');
        this.events.push({ type: 'line', speaker: 'mercer', text: 'Keep moving. The relay breaker is ahead of you.' });
      }
    }

    if (this.phase === 'restored' && atWorkstation && this.relaySynced) {
      this.discoverFifthSignal(atWorkstation);
    }
  }

  drainEvents(): EncounterEvent[] {
    const drained = this.events;
    this.events = [];
    return drained;
  }

  private endingFor(outcome: FinalChoice): { title: string; text: string } {
    if (outcome === 'answer-vale') {
      if (this.consequences.has('entity-contact') && this.consequences.has('other-operator')) {
        return {
          title: 'THE STATION REMEMBERS YOUR NAME',
          text: 'You answered Vale with the log open. Mercer is still on Channel 02. The carrier repeats your operator ID.',
        };
      }
      if (this.consequences.has('looked-behind')) {
        return {
          title: 'THE ROOM KEEPS WATCH',
          text: 'You answered Vale and looked behind the chair. Mercer is still on the radio. The carrier never closes.',
        };
      }
      if (this.consequences.has('refused-look')) {
        return {
          title: 'THE CARRIER LEARNS YOUR ROUTINE',
          text: 'You answered Vale without looking back. Mercer is still on the radio. Something behind the chair now knows your routine.',
        };
      }
      if (this.consequences.has('promise-kept') && this.consequences.has('returned')) {
        return {
          title: 'THE PROMISE HOLDS',
          text: 'You answered Vale and kept your word to Mercer. He is still on Channel 02. The carrier learns the shape of your loyalty.',
        };
      }
      if (this.consequences.has('promise-declined') || this.consequences.has('continued')) {
        return {
          title: 'THE EMPTY CHAIR',
          text: 'You answered Vale after leaving the radio behind. Mercer is still on Channel 02. The carrier knows where you went.',
        };
      }
      return {
        title: 'THE STATION KEEPS LISTENING',
        text: 'You answered Vale. Mercer is still on the radio. The carrier never closes.',
      };
    }

    if (this.consequences.has('wrong-number-evidence')) {
      return {
        title: 'SILENCE WITH EVIDENCE',
        text: 'You cut Carrier 05 after catching the contradictory instructions. Mercer returns. The station falls silent.',
      };
    }
    if (this.consequences.has('looked-behind')) {
      return {
        title: 'SILENCE IN AN EMPTY ROOM',
        text: 'You cut Carrier 05 and looked behind the chair. Mercer returns. The room is empty, but the breathing does not stop.',
      };
    }
    if (this.consequences.has('promise-kept') && this.consequences.has('returned')) {
      return {
        title: 'SILENCE KEPT',
        text: 'You cut Carrier 05 and returned to Mercer as promised. Channel 02 falls quiet. The station finally lets you leave.',
      };
    }
    if (this.consequences.has('promise-declined') || this.consequences.has('continued')) {
      return {
        title: 'SILENCE WITHOUT MERCER',
        text: 'You cut Carrier 05, but Mercer is still waiting for an answer. The station is silent. The radio is not.',
      };
    }
    return {
      title: 'SILENCE ON CHANNEL 02',
      text: 'You cut Carrier 05. Mercer returns. Whatever was outside is no longer transmitting.',
    };
  }
}
