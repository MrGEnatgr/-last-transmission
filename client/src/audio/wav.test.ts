import { describe, expect, it } from 'vitest';
import { encodeWav } from './wav.js';

describe('encodeWav', () => {
  it('writes a valid mono PCM WAV header and converts float samples', () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1]), 16000);
    const bytes = new Uint8Array(wav);
    const view = new DataView(wav);
    const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));

    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 12)).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(wav.byteLength).toBe(44 + 5 * 2);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBeCloseTo(16384, -1);
    expect(view.getInt16(48, true)).toBeCloseTo(-16384, -1);
  });
});
