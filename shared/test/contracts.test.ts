import { describe, expect, it } from 'vitest';
import {
  AudioGenRequestSchema,
  ActionSchema,
  AiResponseSchema,
  TransmissionInputSchema,
} from '../src/schemas.js';

describe('TransmissionInputSchema', () => {
  it('rejects empty and whitespace-only transcripts', () => {
    expect(TransmissionInputSchema.safeParse({ channelId: '02', transcript: '' }).success).toBe(false);
    expect(TransmissionInputSchema.safeParse({ channelId: '02', transcript: '   ' }).success).toBe(false);
  });

  it('trims a valid transcript and preserves the selected channel', () => {
    expect(TransmissionInputSchema.parse({ channelId: '02', transcript: '  Go to the generator.  ' })).toEqual({
      channelId: '02',
      transcript: 'Go to the generator.',
    });
  });

  it('rejects unknown channels and oversized transcripts', () => {
    expect(TransmissionInputSchema.safeParse({ channelId: '99', transcript: 'Hello' }).success).toBe(false);
    expect(TransmissionInputSchema.safeParse({ channelId: '02', transcript: 'x'.repeat(501) }).success).toBe(false);
  });
});

describe('ActionSchema', () => {
  it('requires a target for movement', () => {
    expect(ActionSchema.safeParse({ type: 'move', target: null }).success).toBe(false);
    expect(ActionSchema.safeParse({ type: 'move', target: 'generator' }).success).toBe(true);
  });

  it('requires wait actions to have no target', () => {
    expect(ActionSchema.safeParse({ type: 'wait', target: 'generator' }).success).toBe(false);
    expect(ActionSchema.safeParse({ type: 'wait', target: null }).success).toBe(true);
  });
});

describe('AiResponseSchema', () => {
  const valid = {
    dialogue: 'I can reach the generator, but the corridor is iced over.',
    emotion: 'anxious',
    intent: 'request_clarification',
    action: { type: 'wait', target: null },
    trustDelta: 1,
    stressDelta: 3,
    memory: 'Operator asked Mercer to assess the generator route.',
  };

  it('accepts a complete structured response', () => {
    expect(AiResponseSchema.parse(valid)).toEqual(valid);
  });

  it('rejects missing fields and impossible deltas', () => {
    const { memory: _memory, ...missingMemory } = valid;
    expect(AiResponseSchema.safeParse(missingMemory).success).toBe(false);
    expect(AiResponseSchema.safeParse({ ...valid, trustDelta: 99 }).success).toBe(false);
    expect(AiResponseSchema.safeParse({ ...valid, stressDelta: -99 }).success).toBe(false);
  });

  it('rejects unexpected model fields instead of silently trusting them', () => {
    expect(AiResponseSchema.safeParse({ ...valid, health: 100 }).success).toBe(false);
  });
});

describe('AudioGenRequestSchema', () => {
  it('accepts a bounded text-to-audio request', () => {
    expect(AudioGenRequestSchema.safeParse({
      scripts: [{ text: '[Antarctic wind buffeting a metal vent]' }],
      instruction: 'Cold, distant, oppressive but not horror-staged.',
      responseFormat: 'wav',
    }).success).toBe(true);
  });

  it('rejects empty scripts and overlong instructions', () => {
    expect(AudioGenRequestSchema.safeParse({ scripts: [] }).success).toBe(false);
    expect(AudioGenRequestSchema.safeParse({
      scripts: [{ text: '[wind]' }],
      instruction: 'x'.repeat(501),
    }).success).toBe(false);
  });
});
