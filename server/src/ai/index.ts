import { MockProvider } from './mock.js';
import { Step5Provider } from './step5.js';
import type { AiProvider } from './types.js';

export function createAiProvider(env: NodeJS.ProcessEnv = process.env): AiProvider {
  const mode = (env.AI_MODE ?? 'auto').toLowerCase();
  const apiKey = env.STEPFUN_API_KEY?.trim();

  if (mode === 'mock' || !apiKey) {
    return new MockProvider();
  }

  const inputRate = env.STEPFUN_INPUT_CNY_PER_MILLION_TOKENS?.trim();
  const outputRate = env.STEPFUN_OUTPUT_CNY_PER_MILLION_TOKENS?.trim();
  const parseRate = (value: string | undefined) => {
    if (!value) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  };
  return new Step5Provider({
    apiKey,
    baseUrl: env.STEPFUN_BASE_URL,
    model: env.STEPFUN_MODEL,
    inputCnyPerMillionTokens: parseRate(inputRate),
    outputCnyPerMillionTokens: parseRate(outputRate),
  });
}

export * from './mock.js';
export * from './step5.js';
export * from './types.js';
export * from './entity.js';
