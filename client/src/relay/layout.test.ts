import { describe, expect, it } from 'vitest';
import { RELAY_LAYOUT, findGridPath, getCollisionAabbs, isPointClear } from './layout.js';

describe('Relay 04 layout', () => {
  it('matches the supplied V3 radio-room metric plan', () => {
    expect(RELAY_LAYOUT.width).toBe(6);
    expect(RELAY_LAYOUT.depth).toBe(7.4);
    expect(RELAY_LAYOUT.grossArea).toBe(44.4);
    expect(RELAY_LAYOUT.ceilingHeight).toBe(2.95);
  });

  it('keeps every standing point clear with the shutter closed and open', () => {
    for (const shutterOpen of [false, true]) {
      for (const point of Object.values(RELAY_LAYOUT.points)) {
        expect(isPointClear(point.x, point.z, 0.38, shutterOpen), `${point.x},${point.z}`).toBe(true);
      }
    }
  });

  it('keeps the breaker reachable through the widened service route with either shutter state', () => {
    const closed = findGridPath(RELAY_LAYOUT.points.radio, RELAY_LAYOUT.points.breaker, false);
    const open = findGridPath(RELAY_LAYOUT.points.radio, RELAY_LAYOUT.points.breaker, true);

    expect(closed).not.toBeNull();
    expect(open).not.toBeNull();
    expect((closed!.length - 1) * 0.1).toBeGreaterThan(3);
    expect((open!.length - 1) * 0.1).toBeGreaterThan(3);
  });

  it('adds the shutter as collision only while closed', () => {
    const closed = getCollisionAabbs(false);
    const open = getCollisionAabbs(true);
    expect(closed.some((box) => box.id === 'shutter')).toBe(true);
    expect(open.some((box) => box.id === 'shutter')).toBe(false);
  });
});
