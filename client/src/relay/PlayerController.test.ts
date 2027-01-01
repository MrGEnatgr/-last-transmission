import { describe, expect, it } from 'vitest';
import { PlayerController } from './PlayerController.js';
import { createCollisionWorld } from './collision.js';
import { RELAY_LAYOUT } from './layout.js';

const neutral = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  hurry: false,
};

describe('PlayerController', () => {
  it('uses the supplied physical metrics', () => {
    const controller = new PlayerController();
    expect(controller.height).toBe(1.78);
    expect(controller.eyeHeight).toBe(1.62);
    expect(controller.radius).toBe(0.3);
    expect(controller.walkSpeed).toBe(1.7);
    expect(controller.hurrySpeed).toBe(2.8);
  });

  it('accelerates and stops frame-rate independently at fixed 60 Hz', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, false);
    const controller = new PlayerController({ x: 3, z: 2 });
    for (let index = 0; index < 10; index += 1) controller.step(1 / 60, { ...neutral, forward: true }, world);
    expect(controller.speed).toBeCloseTo(1.7, 1);

    for (let index = 0; index < 8; index += 1) controller.step(1 / 60, neutral, world);
    expect(controller.speed).toBeCloseTo(0, 1);
  });

  it('clamps pitch and supports a half-turn action', () => {
    const controller = new PlayerController();
    controller.addLook(0, -1000);
    expect(controller.pitch).toBeCloseTo(Math.PI * 82 / 180, 5);
    const yaw = controller.yaw;
    controller.halfTurn();
    expect(controller.yaw).toBeCloseTo(yaw + Math.PI, 5);
  });

  it('does not move through the sealed airlock or exterior walls', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, false);
    const controller = new PlayerController({ x: 10.5, z: 2, yaw: Math.PI / 2 });
    for (let index = 0; index < 120; index += 1) controller.step(1 / 60, { ...neutral, forward: true, hurry: true }, world);
    expect(controller.position.x).toBeLessThan(11.7);
  });
});
