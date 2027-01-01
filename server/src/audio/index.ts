import { loadAudioConfig } from './config.js';
import { MockAsrProvider, MockGenProvider, MockTtsProvider } from './mock.js';
import { AudioService } from './service.js';
import { StepFunAsrProvider, StepFunGenProvider, StepFunTtsProvider } from './stepfun.js';

export function createAudioService(env: NodeJS.ProcessEnv = process.env): AudioService {
  const config = loadAudioConfig(env);
  if (config.mode === 'mock' || !config.apiKey) {
    return new AudioService({
      config,
      tts: new MockTtsProvider(),
      asr: new MockAsrProvider(),
      gen: new MockGenProvider(),
    });
  }

  const providerOptions = {
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
    timeoutMs: config.timeoutMs,
  };
  return new AudioService({
    config,
    tts: new StepFunTtsProvider({ ...providerOptions, model: config.models.tts }),
    asr: new StepFunAsrProvider({ ...providerOptions, model: config.models.asr }),
    gen: new StepFunGenProvider({ ...providerOptions, model: config.models.gen }),
  });
}

export * from './config.js';
export * from './service.js';
export * from './stepfun.js';
export * from './types.js';
