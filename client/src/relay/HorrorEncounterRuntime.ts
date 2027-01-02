import type { HorrorEncounterEvent, HorrorEncounterId, HorrorSignals } from './HorrorDirector.js';

export type HorrorSpeaker = 'ward' | 'mercer' | 'park' | 'sokolov' | 'entity' | 'system';
export type HorrorVisual = 'window-presence' | 'chair-shift' | 'breaker-footsteps' | 'powerless-radio' | 'log-entry';
export type HorrorSound =
  | 'knock'
  | 'chair'
  | 'breathing-channel'
  | 'radio-open'
  | 'radio-close'
  | 'footsteps-behind'
  | 'metal-contraction'
  | 'radio-static';

export type HorrorCue =
  | { type: 'sound'; effect: HorrorSound; position?: { x: number; y: number; z: number }; occlusion?: number; delay?: number; key?: string }
  | { type: 'line'; speaker: HorrorSpeaker; text: string }
  | { type: 'visual'; effect: HorrorVisual; duration: number }
  | { type: 'choice'; id: 'do-not-turn-around'; prompt: string }
  | { type: 'outcome'; outcome: 'looked' | 'refused' }
  | { type: 'camera'; yaw: number; pitch: number };

export interface HorrorEncounterSnapshot {
  active: HorrorEncounterId | null;
  elapsed: number;
  outcome: 'looked' | 'refused' | null;
}

const AIRLOCK = { x: 0, y: 1.25, z: 5.85 };
const DESK = { x: -0.25, y: 0.55, z: 0.72 };
const WALL = { x: 2.75, y: 1.35, z: 2.7 };

function priorPhrase(text: string): string {
  const cleaned = text
    .replace(/^(operator|ward|mercer|park|sokolov|vale)[,:]?\s*/i, '')
    .replace(/[.!?]+$/g, '')
    .trim();
  const words = cleaned.split(/\s+/).slice(0, 9).join(' ');
  return words.length >= 4 && words.length <= 64 ? words : 'do you copy';
}

export class HorrorEncounterRuntime {
  private active: HorrorEncounterId | null = null;
  private elapsed = 0;
  private outcome: 'looked' | 'refused' | null = null;
  private variation = 0;
  private flags = new Set<string>();

  start(event: HorrorEncounterEvent, signals: HorrorSignals): HorrorCue[] {
    this.active = event.id;
    this.elapsed = 0;
    this.outcome = null;
    this.variation = event.variation;
    this.flags.clear();

    if (event.id === 'third-knock') {
      this.flags.add('two-knocks');
      return [
        { type: 'sound', effect: 'knock', position: AIRLOCK, occlusion: 0.25, delay: 0, key: 'knock-airlock-1' },
        { type: 'sound', effect: 'knock', position: AIRLOCK, occlusion: 0.25, delay: 0.65, key: 'knock-airlock-2' },
      ];
    }
    if (event.id === 'window') {
      this.flags.add('window-line');
      return [{ type: 'line', speaker: 'park', text: 'Operator… why did you just walk past my window? You are alone in there. I checked.' }];
    }
    if (event.id === 'empty-chair') {
      this.flags.add('chair-sound');
      return [
        { type: 'sound', effect: 'chair', position: { x: -0.9, y: 0.5, z: 1.57 } },
        { type: 'visual', effect: 'chair-shift', duration: 4 },
      ];
    }
    if (event.id === 'breathing-channel') {
      this.flags.add('breathing-open');
      return [
        { type: 'sound', effect: 'radio-open', position: { x: 0.62, y: 1.2, z: 0.57 } },
        { type: 'sound', effect: 'breathing-channel', position: { x: 0.62, y: 1.2, z: 0.57 } },
      ];
    }
    if (event.id === 'impossible-reply') {
      this.flags.add('reply-line');
      return [
        { type: 'sound', effect: 'radio-open', position: { x: 0.62, y: 1.2, z: 0.57 } },
        { type: 'line', speaker: 'entity', text: `You said: “${priorPhrase(signals.priorTransmission)}.” I kept that part.` },
      ];
    }
    if (event.id === 'breaker') return [{ type: 'sound', effect: 'footsteps-behind', occlusion: 0.35, key: 'breaker-step-1' }];
    if (event.id === 'wrong-number') {
      this.flags.add('wrong-number-first');
      return [{ type: 'line', speaker: 'ward', text: 'I have instructions from the operator. They say to leave the reserve breaker alone.' }];
    }
    if (event.id === 'powerless-radio') {
      this.flags.add('powerless-visual');
      return [{ type: 'visual', effect: 'powerless-radio', duration: 9 }];
    }
    if (event.id === 'other-operator') {
      this.flags.add('other-operator-line');
      return [
        { type: 'visual', effect: 'log-entry', duration: 8 },
        { type: 'line', speaker: 'system', text: 'OPERATOR LOG // ENTRY SIGNED WITH YOUR ID. TIMESTAMP PREDATES YOUR ARRIVAL.' },
      ];
    }
    return [
      { type: 'line', speaker: 'mercer', text: 'Whatever you do… don’t turn around.' },
      { type: 'choice', id: 'do-not-turn-around', prompt: 'Look behind you, or keep facing the radio?' },
    ];
  }

  update(dt: number, signals: HorrorSignals): HorrorCue[] {
    if (!this.active || signals.paused || !Number.isFinite(dt) || dt <= 0) return [];
    this.elapsed += dt;
    const cues: HorrorCue[] = [];

    if (this.active === 'third-knock' && this.elapsed >= 5 && !this.flags.has('third-knock')) {
      this.flags.add('third-knock');
      cues.push({ type: 'sound', effect: 'knock', position: this.variation === 1 ? WALL : DESK, occlusion: 0.55, key: 'knock-close' });
    }

    if (this.active === 'window') {
      if (this.elapsed >= 4 && !this.flags.has('presence')) {
        this.flags.add('presence');
        cues.push({ type: 'visual', effect: 'window-presence', duration: 7 });
      }
      if (this.elapsed >= 11 && !this.flags.has('window-end')) {
        this.flags.add('window-end');
        cues.push({ type: 'line', speaker: 'park', text: 'It is only the mast. Ignore me. It is only the mast.' });
      }
    }

    if (this.active === 'breathing-channel') {
      if (!signals.radioReceiving && this.elapsed >= 2.5 && !this.flags.has('breath-2')) {
        this.flags.add('breath-2');
        cues.push({ type: 'sound', effect: 'breathing-channel', position: { x: 0.62, y: 1.2, z: 0.57 } });
      }
      if (this.elapsed >= 11 && !this.flags.has('breath-message')) {
        this.flags.add('breath-message');
        cues.push({ type: 'line', speaker: 'entity', text: 'You hold the key down before you speak. I had noticed.' });
      }
    }

    if (this.active === 'impossible-reply' && this.elapsed >= 5 && !this.flags.has('reply-close')) {
      this.flags.add('reply-close');
      cues.push({ type: 'sound', effect: 'radio-close', position: { x: 0.62, y: 1.2, z: 0.57 } });
    }

    if (this.active === 'breaker' && this.elapsed >= 2.4 && !this.flags.has('breaker-second-step')) {
      this.flags.add('breaker-second-step');
      cues.push({ type: 'sound', effect: 'footsteps-behind', occlusion: 0.5, key: 'breaker-step-2' });
    }

    if (this.active === 'wrong-number') {
      if (this.elapsed >= 5 && !this.flags.has('wrong-number-contradiction')) {
        this.flags.add('wrong-number-contradiction');
        cues.push({ type: 'line', speaker: 'park', text: 'That is not what came through. The operator told me to check the reserve, not abandon it.' });
      }
      if (this.elapsed >= 10 && !this.flags.has('wrong-number-end')) {
        this.flags.add('wrong-number-end');
        cues.push({ type: 'line', speaker: 'system', text: 'CONTRADICTORY INSTRUCTIONS // VERIFY BEFORE ACTING' });
      }
    }

    if (this.active === 'powerless-radio' && this.elapsed >= 3 && !this.flags.has('powerless-line')) {
      this.flags.add('powerless-line');
      cues.push(
        { type: 'sound', effect: 'radio-open', position: { x: 0.62, y: 1.2, z: 0.57 } },
        { type: 'line', speaker: 'entity', text: signals.priorTransmission.trim()
          ? `You are still there. I kept “${priorPhrase(signals.priorTransmission)}” for you.`
          : 'You are still there. I kept the channel open.' },
      );
    }

    if (this.active === 'other-operator' && this.elapsed >= 5 && !this.flags.has('other-operator-end')) {
      this.flags.add('other-operator-end');
      cues.push({ type: 'line', speaker: 'sokolov', text: 'Adrian Vale used that signature. Before you arrived. Do not ask me how I know.' });
    }

    if (this.active === 'do-not-turn-around' && this.elapsed >= 12 && !this.outcome) {
      this.outcome = 'refused';
      cues.push(
        { type: 'outcome', outcome: 'refused' },
        { type: 'line', speaker: 'mercer', text: 'You kept facing the radio. Good. I need you to keep looking at me.' },
      );
    }

    return cues;
  }

  choose(choice: 'look' | 'refuse'): HorrorCue[] {
    if (this.active !== 'do-not-turn-around' || this.outcome) return [];
    this.outcome = choice === 'look' ? 'looked' : 'refused';
    if (choice === 'look') {
      return [
        { type: 'outcome', outcome: 'looked' },
        { type: 'sound', effect: 'breathing-channel', position: { x: -0.9, y: 1.3, z: 1.2 }, occlusion: 0.1 },
        { type: 'line', speaker: 'mercer', text: 'There is nothing behind the chair. Keep your eyes on me.' },
      ];
    }
    return [
      { type: 'outcome', outcome: 'refused' },
      { type: 'line', speaker: 'mercer', text: 'Good. I need you to keep looking at the radio. I cannot see what it is doing.' },
    ];
  }

  interrupt(): boolean {
    if (!this.active) return false;
    this.active = null;
    this.elapsed = 0;
    this.flags.clear();
    return true;
  }

  snapshot(): HorrorEncounterSnapshot {
    return { active: this.active, elapsed: this.elapsed, outcome: this.outcome };
  }

  reset(): void {
    this.active = null;
    this.elapsed = 0;
    this.outcome = null;
    this.variation = 0;
    this.flags.clear();
  }
}
