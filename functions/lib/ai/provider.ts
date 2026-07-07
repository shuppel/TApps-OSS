/**
 * AI Provider Abstraction - TACo Multi-Model Service
 *
 * Unified interface for all AI providers. Callers specify the model;
 * the provider layer handles API differences, retries, and error handling.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { RegisteredModel } from './model-registry';

// ============================================================================
// REQUEST / RESPONSE TYPES
// ============================================================================

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionRequest {
  model: RegisteredModel;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;         // Request structured JSON output
  stream?: boolean;           // Enable SSE streaming
}

export interface CompletionResponse {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  model: string;
  finishReason?: string;
}

/** Callback for streaming chunks */
export type StreamChunkHandler = (chunk: string, isDone: boolean) => void | Promise<void>;

// ============================================================================
// PROVIDER INTERFACE
// ============================================================================

export interface AIProviderClient {
  /** Provider name */
  readonly name: string;

  /** Check if this provider is configured (API key available) */
  isConfigured(env: Record<string, string | undefined>): boolean;

  /** Non-streaming completion */
  complete(request: CompletionRequest, apiKey: string): Promise<CompletionResponse>;

  /** Streaming completion via SSE */
  stream(
    request: CompletionRequest,
    apiKey: string,
    onChunk: StreamChunkHandler
  ): Promise<CompletionResponse>;
}

// ============================================================================
// PROVIDER FACTORY - FIREWORKS + ANTHROPIC (CLAUDE FALLBACK)
// ============================================================================

import { FireworksProvider } from './providers/fireworks';
import { AnthropicProvider } from './providers/anthropic';

const providers: Record<string, AIProviderClient> = {
  fireworks: new FireworksProvider(),
  anthropic: new AnthropicProvider(),
};

export function getProvider(name: string): AIProviderClient | undefined {
  return providers[name];
}

/** Get the API key for a provider from environment */
export function getApiKey(
  provider: string,
  env: Record<string, string | undefined>
): string | undefined {
  switch (provider) {
    case 'fireworks':
      return env.FIREWORKS_API_KEY;
    case 'anthropic':
      return env.ANTHROPIC_API_KEY;
    default:
      return undefined;
  }
}

// ============================================================================
// HIGH-LEVEL API (model-agnostic)
// ============================================================================

import { createLogger } from '../logger';
const aiLog = createLogger('AI');

/**
 * Generate a completion using the specified model.
 * Handles provider selection, API key resolution, and retries.
 */
export async function generateCompletion(
  request: CompletionRequest,
  env: Record<string, string | undefined>
): Promise<CompletionResponse> {
  const provider = getProvider(request.model.provider);
  if (!provider) {
    throw new Error(`Unknown provider: ${request.model.provider}`);
  }

  const apiKey = getApiKey(request.model.provider, env);
  if (!apiKey) {
    throw new Error(`API key not configured for provider: ${request.model.provider}`);
  }

  aiLog.info('Generating completion', {
    provider: provider.name,
    model: request.model.id,
    messages: request.messages.length,
    maxTokens: request.maxTokens ?? request.model.defaultMaxTokens,
  });

  const start = Date.now();
  const response = await provider.complete(
    {
      ...request,
      temperature: request.temperature ?? request.model.defaultTemperature,
      maxTokens: request.maxTokens ?? request.model.defaultMaxTokens,
    },
    apiKey
  );

  aiLog.info('Completion finished', {
    durationMs: Date.now() - start,
    model: response.model,
    outputTokens: response.usage?.outputTokens,
  });

  return response;
}

/**
 * Generate a streaming completion using the specified model.
 */
export async function generateStream(
  request: CompletionRequest,
  env: Record<string, string | undefined>,
  onChunk: StreamChunkHandler
): Promise<CompletionResponse> {
  const provider = getProvider(request.model.provider);
  if (!provider) {
    throw new Error(`Unknown provider: ${request.model.provider}`);
  }

  const apiKey = getApiKey(request.model.provider, env);
  if (!apiKey) {
    throw new Error(`API key not configured for provider: ${request.model.provider}`);
  }

  if (!request.model.capabilities.streaming) {
    // Fallback: collect chunks manually from non-streaming response
    aiLog.warn('Model does not support streaming, falling back to completion', {
      model: request.model.id,
    });
    const response = await provider.complete(request, apiKey);
    await onChunk(response.content, true);
    return response;
  }

  aiLog.info('Starting stream', {
    provider: provider.name,
    model: request.model.id,
  });

  const start = Date.now();
  const response = await provider.stream(
    {
      ...request,
      temperature: request.temperature ?? request.model.defaultTemperature,
      maxTokens: request.maxTokens ?? request.model.defaultMaxTokens,
      stream: true,
    },
    apiKey,
    onChunk
  );

  aiLog.info('Stream finished', {
    durationMs: Date.now() - start,
    model: response.model,
  });

  return response;
}
