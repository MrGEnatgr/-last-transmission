// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager, actionForCode } from './input.js';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('relay input', () => {
  it('maps physical keys to named actions', () => {
    expect(actionForCode('KeyW')).toBe('forward');
    expect(actionForCode('ArrowLeft')).toBe('lookLeft');
    expect(actionForCode('KeyQ')).toBe('halfTurn');
    expect(actionForCode('KeyE')).toBe('interact');
    expect(actionForCode('KeyF')).toBe('flashlight');
    expect(actionForCode('Escape')).toBe('pause');
  });

  it('clears held movement and pauses when focus is lost', () => {
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const onPause = vi.fn();
    const input = new InputManager(canvas, onPause);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(input.isHeld('forward')).toBe(true);

    window.dispatchEvent(new Event('blur'));
    expect(input.isHeld('forward')).toBe(false);
    expect(onPause).toHaveBeenCalledTimes(1);
    input.dispose();
  });

  it('falls back to drag look when pointer lock is rejected', async () => {
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    canvas.requestPointerLock = vi.fn(() => Promise.reject(new Error('denied')));
    const input = new InputManager(canvas, vi.fn());

    await input.requestPointerLock();
    expect(input.lookMethod).toBe('drag');
    input.dispose();
  });
});
