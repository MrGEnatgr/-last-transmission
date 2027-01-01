import { AudioProviderError } from './types.js';
import type { AsrProvider, AsrRequest, AudioResult, GenProvider, GenRequest, TtsProvider, TtsRequest } from './types.js';

function silentWav(durationMs = 600): Buffer {
  const sampleRate = 24_000;
  const sampleCount = Math.floor((durationMs / 1000) * sampleRate);
  const dataSize = sampleCount * 2;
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

export class MockTtsProvider implements TtsProvider {
  async synthesize(_request: TtsRequest): Promise<AudioResult> {
    return {
      audio: silentWav(),
      contentType: 'audio/wav',
      provider: 'MOCK AUDIO — SILENT PLACEHOLDER',
      model: 'mock-tts',
    };
  }

  async *stream(): AsyncIterable<Buffer> {
    yield silentWav();
  }
}

export class MockAsrProvider implements AsrProvider {
  async transcribe(_request: AsrRequest): Promise<{ transcript: string; provider: string; model: string }> {
    throw new AudioProviderError('Mock ASR does not transcribe audio. Use browser recognition or text input.', {
      code: 'unavailable',
    });
  }
}

export class MockGenProvider implements GenProvider {
  async generate(_request: GenRequest): Promise<AudioResult> {
    return {
      audio: silentWav(1200),
      contentType: 'audio/wav',
      provider: 'MOCK AUDIO — SILENT PLACEHOLDER',
      model: 'mock-gen',
    };
  }
}
