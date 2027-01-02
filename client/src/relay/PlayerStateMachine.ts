export type PlayerState =
  | 'STANDING'
  | 'APPROACHING_CHAIR'
  | 'SITTING_DOWN'
  | 'SEATED'
  | 'OPERATING_RADIO'
  | 'STANDING_UP'
  | 'INSPECTING'
  | 'PAUSED';

export interface PlayerPose {
  x: number;
  z: number;
  eyeHeight: number;
  yaw: number;
  pitch: number;
}

export interface PlayerStateOptions {
  reducedMotion?: boolean;
  standPosition?: { x: number; z: number };
  yaw?: number;
  pitch?: number;
}

const STANDING_EYE = 1.62;
const SEATED_EYE = 1.16;
const SEAT = { x: -0.9, z: 1.48 };
const smooth = (value: number) => value * value * (3 - 2 * value);

export class PlayerStateMachine {
  private current: PlayerState = 'STANDING';
  private beforePause: PlayerState = 'STANDING';
  private elapsed = 0;
  private reducedMotion: boolean;
  private readonly standPosition: { x: number; z: number };
  private yaw: number;
  private pitch: number;
  private currentPoseData: PlayerPose;
  private standFromPose: PlayerPose;

  constructor(options: PlayerStateOptions = {}) {
    this.reducedMotion = options.reducedMotion ?? false;
    this.standPosition = options.standPosition ?? { x: -0.9, z: 2.3 };
    this.yaw = options.yaw ?? 0;
    this.pitch = options.pitch ?? -0.12;
    this.currentPoseData = { ...this.standPosition, eyeHeight: STANDING_EYE, yaw: this.yaw, pitch: this.pitch };
    this.standFromPose = { ...this.currentPoseData };
  }

  get state(): PlayerState { return this.current; }
  get canLookBehind(): boolean { return this.current !== 'PAUSED'; }
  get pose(): PlayerPose { return { ...this.currentPoseData }; }
  get currentPose(): PlayerPose { return { ...this.currentPoseData }; }

  setStandPosition(x: number, z: number): void {
    if (this.current !== 'STANDING') return;
    this.standPosition.x = x;
    this.standPosition.z = z;
    this.currentPoseData.x = x;
    this.currentPoseData.z = z;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  requestSit(): void {
    if (this.current !== 'STANDING') return;
    this.current = 'APPROACHING_CHAIR';
    this.elapsed = 0;
  }

  requestStand(): void {
    if (!['APPROACHING_CHAIR', 'SITTING_DOWN', 'SEATED', 'OPERATING_RADIO', 'INSPECTING'].includes(this.current)) return;
    this.standFromPose = { ...this.currentPoseData };
    this.current = 'STANDING_UP';
    this.elapsed = 0;
  }

  beginTransmission(): void {
    if (this.current === 'SEATED') this.current = 'OPERATING_RADIO';
  }

  endTransmission(): void {
    if (this.current === 'OPERATING_RADIO') this.current = 'SEATED';
  }

  beginInspection(): void {
    if (this.current === 'SEATED') this.current = 'INSPECTING';
  }

  endInspection(): void {
    if (this.current === 'INSPECTING') this.current = 'SEATED';
  }

  addLook(dx: number, dy: number, sensitivity: number): void {
    if (this.current === 'PAUSED') return;
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-Math.PI * 82 / 180, Math.min(Math.PI * 82 / 180, this.pitch - dy * sensitivity));
  }

  pause(): void {
    if (this.current === 'PAUSED') return;
    this.beforePause = this.current;
    this.current = 'PAUSED';
  }

  resume(): void {
    if (this.current === 'PAUSED') this.current = this.beforePause;
  }

  reset(position?: { x: number; z: number }): void {
    if (position) {
      this.standPosition.x = position.x;
      this.standPosition.z = position.z;
    }
    this.current = 'STANDING';
    this.beforePause = 'STANDING';
    this.elapsed = 0;
    this.yaw = 0;
    this.pitch = -0.12;
    this.currentPoseData = { ...this.standPosition, eyeHeight: STANDING_EYE, yaw: this.yaw, pitch: this.pitch };
    this.standFromPose = { ...this.currentPoseData };
  }

  update(dt: number): void {
    if (this.current === 'PAUSED') return;
    this.elapsed += dt;
    const approachDuration = this.reducedMotion ? 0.08 : 0.22;
    const sitDuration = this.reducedMotion ? 0.18 : 0.68;
    const standDuration = this.reducedMotion ? 0.16 : 0.62;

    if (this.current === 'APPROACHING_CHAIR' && this.elapsed >= approachDuration) {
      this.current = 'SITTING_DOWN';
      this.elapsed = 0;
    } else if (this.current === 'SITTING_DOWN') {
      const t = smooth(Math.min(1, this.elapsed / sitDuration));
      this.currentPoseData = {
        x: this.standPosition.x + (SEAT.x - this.standPosition.x) * t,
        z: this.standPosition.z + (SEAT.z - this.standPosition.z) * t,
        eyeHeight: STANDING_EYE + (SEATED_EYE - STANDING_EYE) * t,
        yaw: this.yaw,
        pitch: this.pitch,
      };
      if (t >= 1) { this.current = 'SEATED'; this.elapsed = 0; }
      return;
    } else if (this.current === 'STANDING_UP') {
      const t = smooth(Math.min(1, this.elapsed / standDuration));
      this.currentPoseData = {
        x: this.standFromPose.x + (this.standPosition.x - this.standFromPose.x) * t,
        z: this.standFromPose.z + (this.standPosition.z - this.standFromPose.z) * t,
        eyeHeight: this.standFromPose.eyeHeight + (STANDING_EYE - this.standFromPose.eyeHeight) * t,
        yaw: this.yaw,
        pitch: this.pitch,
      };
      if (t >= 1) { this.current = 'STANDING'; this.elapsed = 0; }
      return;
    }

    this.currentPoseData = { ...this.currentPoseData, yaw: this.yaw, pitch: this.pitch };
  }
}
