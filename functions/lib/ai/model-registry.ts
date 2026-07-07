/**
 * AI Model Registry - TACo Multi-Model Service
 *
 * Primary: Fireworks.ai (all features)
 * Fallback: Anthropic Claude (resume parse only, for reliability)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

/** Supported AI providers */
export type AIProvider = 'fireworks' | 'anthropic';

/** Model capabilities */
export interface ModelCapabilities {
  streaming: boolean;
  jsonMode: boolean;        // native JSON/schema output
  toolUse: boolean;
  vision: boolean;
  longContext: boolean;     // > 8k tokens
  fast: boolean;            // < 5s typical latency
  cheap: boolean;           // < $0.001 per 1k tokens
}

/** Registered model definition */
export interface RegisteredModel {
  id: string;               // Provider-specific model ID
  provider: AIProvider;
  displayName: string;
  capabilities: ModelCapabilities;
  contextWindow: number;    // Max tokens
  costPer1kInput: number;   // USD per 1k input tokens
  costPer1kOutput: number;  // USD per 1k output tokens
  defaultTemperature: number;
  defaultMaxTokens: number;
}

// ============================================================================
// FIREWORKS MODELS ONLY
// ============================================================================

export const FIREWORKS_MODELS: Record<string, RegisteredModel> = {
  // Llama 3.3 70B - Best balance of speed/quality for most tasks
  'fireworks-llama-3.3-70b': {
    id: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    provider: 'fireworks',
    displayName: 'Llama 3.3 70B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: false,
      vision: false,
      longContext: true,      // 128k
      fast: true,             // ~2-4s
      cheap: true,            // $0.90 / 1M tokens
    },
    contextWindow: 128_000,
    costPer1kInput: 0.0009,
    costPer1kOutput: 0.0009,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // Llama 3.1 405B - Highest quality, slower
  'fireworks-llama-3.1-405b': {
    id: 'accounts/fireworks/models/llama-v3p1-405b-instruct',
    provider: 'fireworks',
    displayName: 'Llama 3.1 405B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: false,
      vision: false,
      longContext: true,      // 128k
      fast: false,            // ~5-10s
      cheap: false,           // $5.00 / 1M tokens
    },
    contextWindow: 128_000,
    costPer1kInput: 0.005,
    costPer1kOutput: 0.005,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // Llama 3.1 8B - Fastest, cheapest
  'fireworks-llama-3.1-8b': {
    id: 'accounts/fireworks/models/llama-v3p1-8b-instruct',
    provider: 'fireworks',
    displayName: 'Llama 3.1 8B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: false,
      vision: false,
      longContext: true,      // 128k
      fast: true,             // ~1-2s
      cheap: true,            // $0.20 / 1M tokens
    },
    contextWindow: 128_000,
    costPer1kInput: 0.0002,
    costPer1kOutput: 0.0002,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // Mixtral 8x22B - MoE, good for complex reasoning
  'fireworks-mixtral-8x22b': {
    id: 'accounts/fireworks/models/mixtral-8x22b-instruct',
    provider: 'fireworks',
    displayName: 'Mixtral 8x22B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: false,
      vision: false,
      longContext: true,      // 64k
      fast: true,             // ~2-3s
      cheap: true,            // $0.50 / 1M tokens
    },
    contextWindow: 64_000,
    costPer1kInput: 0.0005,
    costPer1kOutput: 0.0005,
    defaultTemperature: 0.1,
    defaultMaxTokens: 4_096,
  },

  // Qwen 2.5 72B - Strong multilingual, tool use
  'fireworks-qwen-2.5-72b': {
    id: 'accounts/fireworks/models/qwen2p5-72b-instruct',
    provider: 'fireworks',
    displayName: 'Qwen 2.5 72B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: false,
      longContext: true,      // 128k
      fast: true,
      cheap: true,
    },
    contextWindow: 128_000,
    costPer1kInput: 0.0009,
    costPer1kOutput: 0.0009,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // Qwen 2.5 32B - Mid-size, fast
  'fireworks-qwen-2.5-32b': {
    id: 'accounts/fireworks/models/qwen2p5-32b-instruct',
    provider: 'fireworks',
    displayName: 'Qwen 2.5 32B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: false,
      longContext: true,      // 128k
      fast: true,
      cheap: true,
    },
    contextWindow: 128_000,
    costPer1kInput: 0.0005,
    costPer1kOutput: 0.0005,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // DeepSeek V3 - Strong reasoning, coding
  'fireworks-deepseek-v3': {
    id: 'accounts/fireworks/models/deepseek-v3',
    provider: 'fireworks',
    displayName: 'DeepSeek V3 (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: false,
      longContext: true,      // 64k
      fast: true,             // ~2-4s
      cheap: true,            // $0.90 / 1M tokens
    },
    contextWindow: 64_000,
    costPer1kInput: 0.0009,
    costPer1kOutput: 0.0009,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // DeepSeek R1 - Reasoning specialist
  'fireworks-deepseek-r1': {
    id: 'accounts/fireworks/models/deepseek-r1',
    provider: 'fireworks',
    displayName: 'DeepSeek R1 (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: false,
      longContext: true,      // 64k
      fast: true,
      cheap: true,
    },
    contextWindow: 64_000,
    costPer1kInput: 0.0015,
    costPer1kOutput: 0.0015,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // MiniMax M2.5 - Existing model from apply/analyze
  'fireworks-minimax-m2.5': {
    id: 'accounts/fireworks/models/minimax-m2p5',
    provider: 'fireworks',
    displayName: 'MiniMax M2.5 (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: false,
      vision: false,
      longContext: true,
      fast: true,
      cheap: true,
    },
    contextWindow: 32_000,
    costPer1kInput: 0.0008,
    costPer1kOutput: 0.0008,
    defaultTemperature: 0.3,
    defaultMaxTokens: 4_096,
  },

  // MiniMax M2.7 - Larger variant with 24k output support
  'fireworks-minimax-m2.7': {
    id: 'accounts/fireworks/models/minimax-m2p7',
    provider: 'fireworks',
    displayName: 'MiniMax M2.7 (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: false,
      vision: false,
      longContext: true,
      fast: true,
      cheap: true,
    },
    contextWindow: 128_000,
    costPer1kInput: 0.0009,
    costPer1kOutput: 0.0009,
    defaultTemperature: 0.6,
    defaultMaxTokens: 24_576,
  },

  // Qwen 3 235B A22B - Large MoE with thinking capability
  'fireworks-qwen-3-235b': {
    id: 'accounts/fireworks/models/qwen3-235b-a22b',
    provider: 'fireworks',
    displayName: 'Qwen 3 235B A22B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: false,
      longContext: true,      // 128k
      fast: false,            // ~5-8s
      cheap: true,            // $0.90 / 1M tokens
    },
    contextWindow: 128_000,
    costPer1kInput: 0.0009,
    costPer1kOutput: 0.0009,
    defaultTemperature: 0.6,
    defaultMaxTokens: 8_192,
  },

  // Qwen 3 VL 30B A3B - Vision-language model with thinking
  'fireworks-qwen-3-vl-30b': {
    id: 'accounts/fireworks/models/qwen3-vl-30b-a3b',
    provider: 'fireworks',
    displayName: 'Qwen 3 VL 30B A3B (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: true,           // Vision enabled
      longContext: true,      // 32k
      fast: true,             // ~2-4s
      cheap: true,            // $0.50 / 1M tokens
    },
    contextWindow: 32_768,
    costPer1kInput: 0.0005,
    costPer1kOutput: 0.0005,
    defaultTemperature: 0.6,
    defaultMaxTokens: 8_192,
  },

  // Qwen 3 VL 30B A3B Thinking - Reasoning specialist with vision
  'fireworks-qwen-3-vl-30b-thinking': {
    id: 'accounts/fireworks/models/qwen3-vl-30b-a3b-thinking',
    provider: 'fireworks',
    displayName: 'Qwen 3 VL 30B A3B Thinking (Fireworks)',
    capabilities: {
      streaming: true,
      jsonMode: true,
      toolUse: true,
      vision: true,           // Vision enabled
      longContext: true,      // 32k
      fast: false,            // ~3-6s (thinking adds latency)
      cheap: true,
    },
    contextWindow: 32_768,
    costPer1kInput: 0.0005,
    costPer1kOutput: 0.0005,
    defaultTemperature: 0.6,
    defaultMaxTokens: 32_768, // Supports longer reasoning outputs
  },
};

// ============================================================================
// ANTHROPIC CLAUDE MODELS (FALLBACK)
// ============================================================================

export const ANTHROPIC_MODELS: Record<string, RegisteredModel> = {
  // Claude Sonnet 4 - Best balance of quality/speed for parsing
  'anthropic-claude-sonnet-4': {
    id: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    displayName: 'Claude Sonnet 4 (Anthropic)',
    capabilities: {
      streaming: true,
      jsonMode: false,        // Anthropic doesn't have native json_mode
      toolUse: true,
      vision: true,
      longContext: true,      // 200k
      fast: true,             // ~2-4s
      cheap: false,           // ~$3.00 / 1M tokens
    },
    contextWindow: 200_000,
    costPer1kInput: 0.003,
    costPer1kOutput: 0.015,
    defaultTemperature: 0.1,
    defaultMaxTokens: 8_192,
  },

  // Claude Haiku 3 - Fastest, cheapest
  'anthropic-claude-haiku-3': {
    id: 'claude-3-haiku-20240307',
    provider: 'anthropic',
    displayName: 'Claude Haiku 3 (Anthropic)',
    capabilities: {
      streaming: true,
      jsonMode: false,
      toolUse: false,
      vision: false,
      longContext: true,      // 200k
      fast: true,             // ~1-2s
      cheap: true,            // ~$0.25 / 1M tokens
    },
    contextWindow: 200_000,
    costPer1kInput: 0.00025,
    costPer1kOutput: 0.00125,
    defaultTemperature: 0.1,
    defaultMaxTokens: 4_096,
  },
};

// ============================================================================
// COMBINED REGISTRY
// ============================================================================

export const ALL_MODELS: Record<string, RegisteredModel> = {
  ...FIREWORKS_MODELS,
  ...ANTHROPIC_MODELS,
};

/** Feature-to-model mapping. Fireworks primary; Anthropic fallback. */
export const FEATURE_MODELS: Record<
  string,
  { primary: string; fallbacks: string[]; parallel?: boolean }
> = {
  // Resume parsing: parallel with Llama 3.3 70B, Claude Sonnet 4 as ultimate fallback
  resume_parse: {
    primary: 'fireworks-llama-3.3-70b',
    fallbacks: ['fireworks-mixtral-8x22b', 'fireworks-qwen-2.5-72b', 'fireworks-llama-3.1-405b', 'anthropic-claude-sonnet-4'],
    parallel: true,
  },

  // Resume mutation: high quality with Llama 405B, Qwen 3 for reasoning
  resume_mutate: {
    primary: 'fireworks-llama-3.1-405b',
    fallbacks: ['fireworks-qwen-3-235b', 'fireworks-deepseek-v3', 'fireworks-llama-3.3-70b'],
  },

  // Job analysis: fast with Llama 3.3 70B
  job_analysis: {
    primary: 'fireworks-llama-3.3-70b',
    fallbacks: ['fireworks-minimax-m2.5', 'fireworks-mixtral-8x22b'],
  },

  // Cover letter generation: high quality
  cover_letter: {
    primary: 'fireworks-llama-3.1-405b',
    fallbacks: ['fireworks-llama-3.3-70b', 'fireworks-deepseek-v3'],
  },

  // Summary generation: fast
  summary_generate: {
    primary: 'fireworks-llama-3.3-70b',
    fallbacks: ['fireworks-qwen-2.5-72b', 'fireworks-llama-3.1-8b'],
  },

  // Task processing (Tempo): balanced
  task_process: {
    primary: 'fireworks-llama-3.3-70b',
    fallbacks: ['fireworks-qwen-2.5-32b', 'fireworks-llama-3.1-8b'],
  },

  // Echoprax workout generation
  echoprax_generate: {
    primary: 'fireworks-llama-3.3-70b',
    fallbacks: ['fireworks-deepseek-v3', 'fireworks-qwen-2.5-72b'],
  },

  // Skills categorization: fast
  skills_categorize: {
    primary: 'fireworks-llama-3.1-8b',
    fallbacks: ['fireworks-qwen-2.5-32b'],
  },
};

/** Get model by ID */
export function getModel(modelId: string): RegisteredModel | undefined {
  return ALL_MODELS[modelId];
}

/** Resolve model for a feature (with fallback chain) */
export function resolveModelForFeature(
  feature: string,
  envModelOverride?: string
): { model: RegisteredModel; resolvedId: string } | null {
  // Environment override takes precedence (for testing/new models)
  if (envModelOverride && ALL_MODELS[envModelOverride]) {
    return { model: ALL_MODELS[envModelOverride], resolvedId: envModelOverride };
  }

  const config = FEATURE_MODELS[feature];
  if (!config) return null;

  const idsToTry = [config.primary, ...config.fallbacks];
  for (const id of idsToTry) {
    const model = ALL_MODELS[id];
    if (model) return { model, resolvedId: id };
  }

  return null;
}

/** Check if a feature supports parallel parsing */
export function supportsParallel(feature: string): boolean {
  return FEATURE_MODELS[feature]?.parallel === true;
}

/** List all models for a provider */
export function getModelsByProvider(provider: AIProvider): RegisteredModel[] {
  return Object.values(ALL_MODELS).filter((m) => m.provider === provider);
}

/** Get all available models (Fireworks + Anthropic) */
export function getAllModels(): RegisteredModel[] {
  return Object.values(ALL_MODELS);
}
