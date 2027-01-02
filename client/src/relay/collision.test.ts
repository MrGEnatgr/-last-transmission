import { describe, expect, it } from 'vitest';
import { createCollisionWorld, moveCapsule } from './collision.js';
import { RELAY_LAYOUT } from './layout.js';

describe('capsule collision', () => {
  it('stops before a solid wall without penetrating it', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, false);
    const result = moveCapsule(world, { x: 0.5, z: 0.5 }, 0, -2, 0.3);

    expect(result.z).toBeGreaterThanOrEqual(0.08);
    expect(result.collided).toBe(true);
  });

  it('slides along a wall when moving diagonally', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, false);
    const result = moveCapsule(world, { x: 2.4, z: 1.8 }, 1, -1, 0.3);

    expect(result.x).toBeGreaterThan(2.4);
    expect(result.z).toBeGreaterThanOrEqual(0.08);
    expect(result.collided).toBe(true);
  });

  it('cannot tunnel through the closed shutter at hurry speed', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, false);
    const result = moveCapsule(world, { x: 0, z: 5.3 }, 0, 2, 0.3);

    expect(result.z).toBeLessThan(5.66);
    expect(result.collided).toBe(true);
  });

  it('passes through the shutter after it opens', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, true);
    const result = moveCapsule(world, { x: 0, z: 5.3 }, 0, 2, 0.3);

    expect(result.z).toBeGreaterThan(6.8);
    expect(result.z).toBeLessThan(7.1);
    expect(result.collided).toBe(true);
  });
});
