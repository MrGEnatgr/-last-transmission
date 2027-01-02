import type { AiResponse, CharacterContext, EntityContext, EntityResponse, ProviderInfo } from '@dead-air/shared';

export interface AiProvider {
  readonly info: ProviderInfo;
  generate(
    context: CharacterContext,
    options?: AiGenerateOptions,
  ): Promise<AiResponse>;
  generateEntity?(
    context: EntityContext,
    options?: AiGenerateOptions,
  ): Promise<EntityResponse>;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  estimatedCostCny: number;
  latencyMs: number;
  attempts: number;
  costConfigured: boolean;
}

export interface AiGenerateOptions {
  signal?: AbortSignal;
  onUsage?: (usage: AiUsage) => void;
}
