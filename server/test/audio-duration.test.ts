import { describe, expect, it } from 'vitest';
import { readWavDurationMs } from '../src/audio/duration.js';

function wav(sampleRate: number, dataSize: number): Buffer {
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}

describe('readWavDurationMs', () => {
  it('derives duration from sample rate and data size', () => {
    expect(readWavDurationMs(wav(16000, 32000))).toBe(1000);
    expect(readWavDurationMs(wav(24000, 24000))).toBe(500);
  });

  it('rejects malformed or non-WAV input', () => {
    expect(readWavDurationMs(Buffer.from('not a wav'))).toBeNull();
    expect(readWavDurationMs(Buffer.alloc(10))).toBeNull();
  });

  it('rejects spoofed byte rate and truncated data chunks', () => {
    const spoofed = wav(16000, 32000);
    spoofed.writeUInt32LE(0xffffffff, 28);
    expect(readWavDurationMs(spoofed)).toBeNull();

    const truncated = wav(16000, 32000);
    truncated.writeUInt32LE(64000, 40);
    expect(readWavDurationMs(truncated)).toBeNull();
  });
});
