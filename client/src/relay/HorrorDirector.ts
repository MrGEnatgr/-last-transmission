export type HorrorEncounterId =
  | 'third-knock'
  | 'window'
  | 'empty-chair'
  | 'breathing-channel'
  | 'impossible-reply'
  | 'breaker'
  | 'wrong-number'
  | 'powerless-radio'
  | 'other-operator'
  | 'do-not-turn-around';

export type HorrorCategory = 'ambient' | 'psychological' | 'narrative' | 'major';
export type HorrorMovementPattern = 'still' | 'walking' | 'returning';

export interface HorrorSignals {
  act: number;
  position: { x: number; z: number };
  yaw: number;
  seated: boolean;
  atWorkstation: boolean;
  awaySeconds: number;
  darknessSeconds: number;
  flashlight: boolean;
  electrical: 'normal' | 'unstable' | 'brownout' | 'blackout' | 'emergency' | 'restored';
  breakerOpen: boolean;
  doorVisible: boolean;
  windowVisible: boolean;
  chairVisible: boolean;
  criticalDialogue: boolean;
  radioReceiving: boolean;
  recentTransmissions: number;
  ignoredSeconds: number;
  trust: number;
  stress: number;
  hesitationSeconds: number;
  repeatedChecks: number;
  movement: HorrorMovementPattern;
  inspectedObjects: string[];
  priorTransmission: string;
  paused: boolean;
}

export interface HorrorEncounterEvent {
  type: 'horror-encounter';
  id: HorrorEncounterId;
  category: HorrorCategory;
  variation: number;
  tension: number;
}

export interface HorrorDirectorSnapshot {
  seed: number;
  randomState: number;
  tension: number;
  elapsed: number;
  timeSinceEncounter: number;
  recoveryRemaining: number;
  activeEncounter: HorrorEncounterId | null;
  activeRemaining: number;
  counts: Partial<Record<HorrorEncounterId, number>>;
  lastFired: Partial<Record<HorrorEncounterId, number>>;
}

interface EncounterDefinition {
  id: HorrorEncounterId;
  category: HorrorCategory;
  minTension: number;
  priority: number;
  cooldown: number;
  maxPerSession: number;
  duration: number;
  recovery: number;
  allowsCriticalDialogue?: boolean;
  eligible: (signals: HorrorSignals) => boolean;
}

const BREAKER_POINT = { x: 2.3, z: 3.7 };

const DEFINITIONS: EncounterDefinition[] = [
  {
    id: 'third-knock', category: 'ambient', minTension: 21, priority: 5,
    cooldown: 90, maxPerSession: 1, duration: 3, recovery: 6,
    eligible: (s) => s.act >= 2 && !s.radioReceiving && (s.awaySeconds >= 6 || s.darknessSeconds >= 3),
  },
  {
    id: 'window', category: 'psychological', minTension: 41, priority: 8,
    cooldown: 120, maxPerSession: 1, duration: 8, recovery: 14,
    eligible: (s) => s.act >= 3 && !s.radioReceiving && (s.windowVisible || s.atWorkstation),
  },
  {
    id: 'empty-chair', category: 'psychological', minTension: 41, priority: 12,
    cooldown: 110, maxPerSession: 1, duration: 4, recovery: 12,
    eligible: (s) => s.act >= 3 && !s.seated && !s.chairVisible && s.awaySeconds >= 6,
  },
  {
    id: 'breathing-channel', category: 'psychological', minTension: 45, priority: 9,
    cooldown: 120, maxPerSession: 1, duration: 10, recovery: 16,
    eligible: (s) => s.act >= 3 && s.atWorkstation && s.priorTransmission.length > 0 && !s.radioReceiving,
  },
  {
    id: 'impossible-reply', category: 'narrative', minTension: 55, priority: 14,
    cooldown: 150, maxPerSession: 1, duration: 9, recovery: 18,
    eligible: (s) => s.act >= 4 && s.atWorkstation && s.priorTransmission.trim().length > 0 && !s.radioReceiving,
  },
  {
    id: 'breaker', category: 'psychological', minTension: 30, priority: 11,
    cooldown: 100, maxPerSession: 1, duration: 6, recovery: 12,
    eligible: (s) => s.act >= 2 && s.breakerOpen && !s.radioReceiving &&
      Math.hypot(s.position.x - BREAKER_POINT.x, s.position.z - BREAKER_POINT.z) < 2.2,
  },
  {
    id: 'wrong-number', category: 'narrative', minTension: 50, priority: 13,
    cooldown: 160, maxPerSession: 1, duration: 12, recovery: 20,
    eligible: (s) => s.act >= 3 && s.recentTransmissions >= 3 && !s.radioReceiving,
  },
  {
    id: 'powerless-radio', category: 'major', minTension: 60, priority: 18,
    cooldown: 180, maxPerSession: 1, duration: 10, recovery: 35,
    eligible: (s) => s.act >= 3 && s.atWorkstation && (s.electrical === 'blackout' || s.electrical === 'emergency'),
  },
  {
    id: 'other-operator', category: 'narrative', minTension: 50, priority: 15,
    cooldown: 170, maxPerSession: 1, duration: 8, recovery: 18,
    eligible: (s) => s.act >= 4 && s.inspectedObjects.includes('logbook'),
  },
  {
    id: 'do-not-turn-around', category: 'major', minTension: 81, priority: 100,
    cooldown: 240, maxPerSession: 1, duration: 12, recovery: 40,
    allowsCriticalDialogue: true,
    eligible: (s) => s.act >= 5 && s.criticalDialogue && s.radioReceiving && s.trust >= 50,
  },
];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export class HorrorDirector {
  private seed: number;
  private randomState: number;
  private tension = 0;
  private elapsed = 0;
  private timeSinceEncounter = 999;
  private recoveryRemaining = 0;
  private activeEncounter: HorrorEncounterId | null = null;
  private activeRemaining = 0;
  private counts: Partial<Record<HorrorEncounterId, number>> = {};
  private lastFired: Partial<Record<HorrorEncounterId, number>> = {};

  constructor(options: { seed?: number; initialTension?: number } = {}) {
    this.seed = options.seed ?? 734;
    this.randomState = this.seed >>> 0;
    this.tension = clamp(options.initialTension ?? 0, 0, 100);
  }

  snapshot(): HorrorDirectorSnapshot {
    return {
      seed: this.seed,
      randomState: this.randomState,
      tension: this.tension,
      elapsed: this.elapsed,
      timeSinceEncounter: this.timeSinceEncounter,
      recoveryRemaining: this.recoveryRemaining,
      activeEncounter: this.activeEncounter,
      activeRemaining: this.activeRemaining,
      counts: { ...this.counts },
      lastFired: { ...this.lastFired },
    };
  }

  update(dt: number, signals: HorrorSignals): HorrorEncounterEvent[] {
    if (signals.paused || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 1);
    this.elapsed += step;
    this.timeSinceEncounter += step;
    this.recoveryRemaining = Math.max(0, this.recoveryRemaining - step);
    this.activeRemaining = Math.max(0, this.activeRemaining - step);
    if (this.activeRemaining === 0) this.activeEncounter = null;

    const isolationPressure = signals.darknessSeconds > 0 ? 1.05 : 0;
    const awayPressure = signals.awaySeconds > 4 ? 0.22 : 0;
    const ignoredPressure = signals.ignoredSeconds > 8 ? 0.12 : 0;
    const stressPressure = (signals.stress - 50) * 0.004;
    const hesitationPressure = signals.hesitationSeconds > 3 ? 0.04 : 0;
    const checkingPressure = signals.repeatedChecks * 0.025;
    const safeWorkstation = signals.atWorkstation && (signals.electrical === 'normal' || signals.electrical === 'restored');
    const recovery = safeWorkstation ? 0.72 + (signals.trust - 50) * 0.004 : 0;
    const flashlightRelief = signals.flashlight ? 0.04 : 0;
    this.tension = clamp(this.tension + (isolationPressure + awayPressure + ignoredPressure + stressPressure + hesitationPressure + checkingPressure - recovery - flashlightRelief) * step, 0, 100);

    if (this.activeEncounter || this.recoveryRemaining > 0 || this.timeSinceEncounter < 4) return [];
    const candidates = DEFINITIONS.filter((definition) => {
      const count = this.counts[definition.id] ?? 0;
      const last = this.lastFired[definition.id] ?? -Infinity;
      return count < definition.maxPerSession &&
        this.elapsed - last >= definition.cooldown &&
        this.tension >= definition.minTension &&
        (definition.allowsCriticalDialogue || !signals.criticalDialogue) &&
        definition.eligible(signals);
    });
    if (!candidates.length) return [];

    let best: { definition: EncounterDefinition; score: number; variation: number } | null = null;
    for (const definition of candidates) {
      const variation = this.nextRandom();
      const bandCenter = definition.minTension + 12;
      const bandFit = 8 - Math.abs(this.tension - bandCenter) * 0.08;
      const context = definition.category === 'major' ? 12 : definition.category === 'narrative' ? 6 : 0;
      const score = definition.priority + bandFit + context + variation * 4;
      if (!best || score > best.score) best = { definition, score, variation };
    }
    if (!best) return [];

    const event: HorrorEncounterEvent = {
      type: 'horror-encounter',
      id: best.definition.id,
      category: best.definition.category,
      variation: Math.floor(best.variation * 3),
      tension: this.tension,
    };
    this.counts[best.definition.id] = (this.counts[best.definition.id] ?? 0) + 1;
    this.lastFired[best.definition.id] = this.elapsed;
    this.timeSinceEncounter = 0;
    this.activeEncounter = best.definition.id;
    this.activeRemaining = best.definition.duration;
    this.recoveryRemaining = best.definition.recovery;
    return [event];
  }

  ensureTension(minimum: number): void {
    this.tension = clamp(this.tension, minimum, 100);
  }

  interrupt(id: HorrorEncounterId): boolean {
    if (this.activeEncounter !== id) return false;
    this.activeEncounter = null;
    this.activeRemaining = 0;
    this.recoveryRemaining = Math.max(this.recoveryRemaining, 10);
    this.lastFired[id] = this.elapsed;
    return true;
  }

  restore(snapshot: HorrorDirectorSnapshot): void {
    this.seed = snapshot.seed;
    this.randomState = snapshot.randomState >>> 0;
    this.tension = clamp(snapshot.tension, 0, 100);
    this.elapsed = Math.max(0, snapshot.elapsed);
    this.timeSinceEncounter = Math.max(0, snapshot.timeSinceEncounter);
    this.recoveryRemaining = Math.max(0, snapshot.recoveryRemaining);
    this.activeEncounter = snapshot.activeEncounter;
    this.activeRemaining = Math.max(0, snapshot.activeRemaining);
    this.counts = { ...snapshot.counts };
    this.lastFired = { ...snapshot.lastFired };
  }

  reset(): void {
    this.randomState = this.seed >>> 0;
    this.tension = 0;
    this.elapsed = 0;
    this.timeSinceEncounter = 999;
    this.recoveryRemaining = 0;
    this.activeEncounter = null;
    this.activeRemaining = 0;
    this.counts = {};
    this.lastFired = {};
  }

  private nextRandom(): number {
    this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return this.randomState / 4294967296;
  }
}
