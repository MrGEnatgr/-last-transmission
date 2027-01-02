import { describe, expect, it } from 'vitest';
import { directionalCaption } from './DirectionalCaption.js';

describe('directionalCaption', () => {
  it('describes sources relative to camera yaw', () => {
    expect(directionalCaption({ x: 0, z: 2 }, { x: 0, z: 0 }, 0)).toBe('AHEAD');
    expect(directionalCaption({ x: 0, z: 2 }, { x: 0, z: 4 }, 0)).toBe('BEHIND');
    expect(directionalCaption({ x: 0, z: 2 }, { x: 2, z: 2 }, 0)).toBe('RIGHT');
    expect(directionalCaption({ x: 0, z: 2 }, { x: -2, z: 2 }, 0)).toBe('LEFT');
  });

  it('marks very close sources as near', () => {
    expect(directionalCaption({ x: 0, z: 2 }, { x: 0.2, z: 1.9 }, 0)).toBe('NEAR');
  });
});
