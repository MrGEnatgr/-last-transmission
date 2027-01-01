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
    const result = moveCapsule(world, { x: 0.5, z: 0.5 }, 1, -1, 0.3);

    expect(result.x).toBeGreaterThan(0.5);
    expect(result.z).toBeGreaterThanOrEqual(0.08);
    expect(result.collided).toBe(true);
  });

  it('cannot tunnel through the closed shutter at hurry speed', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, false);
    const result = moveCapsule(world, { x: 6.3, z: 4.4 }, 2, 0, 0.3);

    expect(result.x).toBeLessThan(6.62);
    expect(result.collided).toBe(true);
  });

  it('passes through the shutter after it opens', () => {
    const world = createCollisionWorld(RELAY_LAYOUT, true);
    const result = moveCapsule(world, { x: 6.3, z: 4.4 }, 2, 0, 0.3);

    expect(result.x).toBeCloseTo(8.3, 5);
    expect(result.collided).toBe(false);
  });
});
