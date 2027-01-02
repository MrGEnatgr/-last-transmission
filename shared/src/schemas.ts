import { z } from 'zod';

export const ChannelIdSchema = z.enum(['01', '02', '03', '04', '05']);

export const SessionIdSchema = z.string().uuid();

export const SessionOptionsSchema = z
  .object({
    seed: z.number().int().min(0).max(2_147_483_647).optional(),
    simulationSpeed: z.number().min(1).max(20).optional(),
    demoMode: z.boolean().optional(),
    rescueSeconds: z.number().int().min(30).max(720).optional(),
    relayEncounter: z.boolean().optional(),
  })
  .strict();

export const RelayEventSchema = z
  .object({ type: z.literal('power_restored') })
  .strict();

export const SurvivorIdSchema = z.enum(['ward', 'mercer', 'park', 'sokolov', 'vale']);

export const TtsRequestSchema = z
  .object({
    text: z.string().trim().min(1).max(1000),
    survivorId: SurvivorIdSchema,
    sessionId: SessionIdSchema,
    instruction: z.string().trim().max(500).optional(),
    cacheKey: z.string().trim().min(1).max(80).optional(),
    responseFormat: z.enum(['mp3', 'wav', 'flac', 'opus', 'pcm']).optional(),
    sampleRate: z.union([z.literal(8000), z.literal(16000), z.literal(22050), z.literal(24000), z.literal(48000)]).optional(),
    speed: z.number().min(0.5).max(2).optional(),
    volume: z.number().min(0.1).max(2).optional(),
  })
  .strict();

export const AudioGenRequestSchema = z
  .object({
    scripts: z.array(z.object({
      text: z.string().trim().min(1).max(1000),
      speaker: z.string().trim().min(1).max(80).optional(),
    }).strict()).min(1).max(20),
    instruction: z.string().trim().max(500).optional(),
    roles: z.array(z.object({
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().min(1).max(500),
    }).strict()).max(20).optional(),
    responseFormat: z.enum(['mp3', 'wav', 'flac', 'opus', 'pcm']).optional(),
  })
  .strict()
  .superRefine((request, context) => {
    const scriptLength = request.scripts.reduce((total, script) => total + script.text.length, 0);
    if (scriptLength > 1000) {
      context.addIssue({ code: 'custom', path: ['scripts'], message: 'Combined script length must be 1000 characters or less.' });
    }
    const roleLength = (request.roles ?? []).reduce((total, role) => total + role.name.length + role.description.length, 0);
    if (roleLength > 500) {
      context.addIssue({ code: 'custom', path: ['roles'], message: 'Combined role length must be 500 characters or less.' });
    }
  });

export const TransmissionInputSchema = z
  .object({
    channelId: ChannelIdSchema,
    transcript: z.string().trim().min(1, 'Transcript cannot be empty.').max(500, 'Transcript is too long.'),
    requestId: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const EntityTransmissionInputSchema = z
  .object({
    transcript: z.string().trim().min(1, 'Transcript cannot be empty.').max(500, 'Transcript is too long.'),
    requestId: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const AudioFallbackReportSchema = z
  .object({
    operation: z.enum(['asr', 'tts']),
  })
  .strict();

export const ActionSchema = z
  .object({
    type: z.enum([
      'wait',
      'move',
      'restore_power',
      'upgrade_generator',
      'allocate_power',
      'open_door',
      'investigate',
      'treat',
      'shelter',
      'evacuate',
    ]),
    target: z.string().trim().min(1).max(80).nullable(),
  })
  .strict()
  .superRefine((action, context) => {
    if (action.type === 'wait' && action.target !== null) {
      context.addIssue({
        code: 'custom',
        path: ['target'],
        message: 'Wait actions cannot target a room or door.',
      });
    }

    if (action.type !== 'wait' && action.target === null) {
      context.addIssue({
        code: 'custom',
        path: ['target'],
        message: `${action.type} actions require a target.`,
      });
    }
  });

export const AiResponseSchema = z
  .object({
    dialogue: z.string().trim().min(1).max(600),
    emotion: z.enum([
      'calm',
      'anxious',
      'afraid',
      'angry',
      'frustrated',
      'confused',
      'relieved',
      'guarded',
      'unnerved',
    ]),
    intent: z.enum([
      'follow',
      'refuse',
      'request_clarification',
      'warn',
      'challenge',
      'reassure',
      'investigate',
      'wait',
      'deceive',
    ]),
    action: ActionSchema,
    trustDelta: z.number().int().min(-10).max(10),
    stressDelta: z.number().int().min(-10).max(20),
    fearDelta: z.number().int().min(-10).max(20).optional(),
    fatigueDelta: z.number().int().min(-10).max(20).optional(),
    moraleDelta: z.number().int().min(-10).max(20).optional(),
    relationshipDeltas: z.record(
      z.enum(['ward', 'mercer', 'park', 'sokolov', 'vale']),
      z.number().int().min(-10).max(10),
    ).optional(),
    memory: z.string().trim().min(1).max(240),
  })
  .strict();

export const EntityStageSchema = z.enum(['contact', 'echo', 'warning']);

export const EntityResponseSchema = z
  .object({
    dialogue: z.string().trim().min(1).max(600),
    emotion: z.enum([
      'calm',
      'anxious',
      'afraid',
      'angry',
      'frustrated',
      'confused',
      'relieved',
      'guarded',
      'unnerved',
    ]),
    intent: z.enum(['acknowledge', 'echo', 'warn', 'question', 'refuse', 'wait']),
    stage: EntityStageSchema,
  })
  .strict();

export const ProviderInfoSchema = z
  .object({
    mode: z.enum(['step5', 'mock']),
    model: z.string().nullable(),
    label: z.string(),
  })
  .strict();

export type ChannelId = z.infer<typeof ChannelIdSchema>;
export type SurvivorId = z.infer<typeof SurvivorIdSchema>;
export type SessionOptions = z.infer<typeof SessionOptionsSchema>;
export type RelayEvent = z.infer<typeof RelayEventSchema>;
export type TtsRequest = z.infer<typeof TtsRequestSchema>;
export type AudioGenRequest = z.infer<typeof AudioGenRequestSchema>;
export type TransmissionInput = z.infer<typeof TransmissionInputSchema>;
export type EntityTransmissionInput = z.infer<typeof EntityTransmissionInputSchema>;
export type AudioFallbackReport = z.infer<typeof AudioFallbackReportSchema>;
export type GameAction = z.infer<typeof ActionSchema>;
export type AiResponse = z.infer<typeof AiResponseSchema>;
export type EntityStage = z.infer<typeof EntityStageSchema>;
export type EntityResponse = z.infer<typeof EntityResponseSchema>;
export type ProviderInfo = z.infer<typeof ProviderInfoSchema>;
