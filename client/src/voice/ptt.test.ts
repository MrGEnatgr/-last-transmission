import { describe, expect, it } from 'vitest';
import { pttReducer, initialPttState } from './ptt.js';

describe('pttReducer', () => {
  it('moves from idle to recording and then processing with a transcript', () => {
    const recording = pttReducer(initialPttState, { type: 'START' });
    expect(recording.phase).toBe('recording');

    const processing = pttReducer(recording, { type: 'STOP', transcript: 'Go to the generator.' });
    expect(processing.phase).toBe('processing');
    expect(processing.transcript).toBe('Go to the generator.');
  });

  it('rejects empty speech and returns to idle with a useful message', () => {
    const recording = pttReducer(initialPttState, { type: 'START' });
    const empty = pttReducer(recording, { type: 'STOP', transcript: '   ' });

    expect(empty.phase).toBe('idle');
    expect(empty.error).toContain('No speech detected');
  });

  it('locks transmission while receiving', () => {
    const receiving = pttReducer(initialPttState, { type: 'RECEIVE' });
    const blocked = pttReducer(receiving, { type: 'START' });

    expect(blocked.phase).toBe('receiving');
    expect(blocked.error).toContain('Receive only');
  });

  it('recovers from provider errors without losing the text fallback', () => {
    const failed = pttReducer(initialPttState, { type: 'FAIL', message: 'Microphone permission denied.' });
    expect(failed.phase).toBe('idle');
    expect(failed.error).toBe('Microphone permission denied.');

    const reset = pttReducer(failed, { type: 'RESET_ERROR' });
    expect(reset.error).toBeNull();
  });
});
