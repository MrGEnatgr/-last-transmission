import type { CapsulePosition, CollisionWorld } from './collision.js';
import { moveCapsule } from './collision.js';

export interface ControllerInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  hurry: boolean;
}

export interface PlayerControllerOptions extends Partial<CapsulePosition> {
  yaw?: number;
  pitch?: number;
  reducedMotion?: boolean;
}

export interface ControllerStepResult {
  footstep: boolean;
  collided: boolean;
}

const WALK_ACCELERATION = 1.7 / 0.16;
const WALK_DECELERATION = 1.7 / 0.12;
const HURRY_ACCELERATION = 2.8 / 0.16;
const HURRY_DECELERATION = 2.8 / 0.12;
const MAX_PITCH = Math.PI * 82 / 180;

function approachVector(
  x: number,
  z: number,
  targetX: number,
  targetZ: number,
  maxDelta: number,
): { x: number; z: number } {
  const dx = targetX - x;
  const dz = targetZ - z;
  const distance = Math.hypot(dx, dz);
  if (distance <= maxDelta || distance === 0) return { x: targetX, z: targetZ };
  return { x: x + (dx / distance) * maxDelta, z: z + (dz / distance) * maxDelta };
}

export class PlayerController {
  readonly height = 1.78;
  readonly eyeHeight = 1.62;
  readonly radius = 0.3;
  readonly walkSpeed = 1.7;
  readonly hurrySpeed = 2.8;
  reducedMotion: boolean;

  position: CapsulePosition;
  velocity = { x: 0, z: 0 };
  yaw: number;
  pitch: number;
  grounded = true;
  sensitivity = 0.0022;
  private footstepDistance = 0;

  constructor(options: PlayerControllerOptions = {}) {
    this.position = { x: options.x ?? 3, z: options.z ?? 2 };
    this.yaw = options.yaw ?? 0;
    this.pitch = options.pitch ?? 0;
    this.reducedMotion = options.reducedMotion ?? false;
  }

  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  get forwardVector(): CapsulePosition {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  get rightVector(): CapsulePosition {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }

  addLook(deltaX: number, deltaY: number): void {
    this.yaw -= deltaX * this.sensitivity;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - deltaY * this.sensitivity));
  }

  halfTurn(): void {
    this.yaw += Math.PI;
  }

  reset(position: CapsulePosition, yaw = 0): void {
    this.position = { ...position };
    this.velocity = { x: 0, z: 0 };
    this.yaw = yaw;
    this.pitch = 0;
    this.footstepDistance = 0;
  }

  step(dt: number, input: ControllerInput, world: CollisionWorld): ControllerStepResult {
    const forwardAmount = Number(input.forward) - Number(input.backward);
    const rightAmount = Number(input.right) - Number(input.left);
    const forward = this.forwardVector;
    const right = this.rightVector;
    let wishX = forward.x * forwardAmount + right.x * rightAmount;
    let wishZ = forward.z * forwardAmount + right.z * rightAmount;
    const wishLength = Math.hypot(wishX, wishZ);
    if (wishLength > 1) {
      wishX /= wishLength;
      wishZ /= wishLength;
    }

    const targetSpeed = input.hurry ? this.hurrySpeed : this.walkSpeed;
    const targetX = wishX * targetSpeed;
    const targetZ = wishZ * targetSpeed;
    const hasInput = wishLength > 0;
    const acceleration = input.hurry
      ? (hasInput ? HURRY_ACCELERATION : HURRY_DECELERATION)
      : (hasInput ? WALK_ACCELERATION : WALK_DECELERATION);
    this.velocity = approachVector(this.velocity.x, this.velocity.z, targetX, targetZ, acceleration * dt);

    const beforeX = this.position.x;
    const beforeZ = this.position.z;
    const moved = moveCapsule(world, this.position, this.velocity.x * dt, this.velocity.z * dt, this.radius);
    this.position = { x: moved.x, z: moved.z };
    const distance = Math.hypot(this.position.x - beforeX, this.position.z - beforeZ);
    this.footstepDistance += distance;
    const footstep = this.footstepDistance >= 1.35 && this.speed > 0.25;
    if (footstep) this.footstepDistance = 0;

    return { footstep, collided: moved.collided };
  }
}
