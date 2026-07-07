/**
 * Fireworks Provider - OpenAI-compatible API implementation
 *
 * Fireworks.ai uses the OpenAI chat completions format.
 * Supports streaming via SSE and native JSON mode.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { AIProviderClient, CompletionRequest, CompletionResponse, StreamChunkHandler } from '../provider';
import { createLogger } from '../../logger';

const log = createLogger('AI:Fireworks');
const FIREWORKS_API_URL = 'https://api.fireworks.ai/inference/v1/chat/completions';

export class FireworksProvider implements AIProviderClient {
  readonly name = 'fireworks';

  isConfigured(env: Record<string, string | undefined>): boolean {
    return !!env.FIREWORKS_API_KEY;
  }

  async complete(request: CompletionRequest, apiKey: string): Promise<CompletionResponse> {
    const body: Record<string, unknown> = {
      model: request.model.id,
      messages: request.messages,
      temperature: request.temperature ?? request.model.defaultTemperature,
      max_tokens: request.maxTokens ?? request.model.defaultMaxTokens,
    };

    if (request.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const bodyJson = JSON.stringify(body);
    log.info('Fireworks REQ', {
      url: FIREWORKS_API_URL,
      model: request.model.id,
      jsonMode: request.jsonMode,
      bodyChars: bodyJson.length,
      lastUserPromptChars: request.messages.at(-1)?.content?.length ?? 0,
    });

    const response = await fetch(FIREWORKS_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: bodyJson,
    });

    if (!response.ok) {
      const errorText = await response.text();
      log.error('Fireworks API error', { status: response.status, error: errorText.slice(0, 500) });
      throw new Error(`Fireworks API error ${response.status}: ${errorText.slice(0, 500)}`);
    }

    const data = (await response.json()) as {
      choices?: [{ message?: { content?: string }; finish_reason?: string }];
      usage?: { prompt_tokens: number; completion_tokens: number };
      error?: { message?: string };
    };

    if (data.error) {
      log.error('Fireworks payload error', { message: data.error.message });
      throw new Error(`Fireworks error: ${data.error.message}`);
    }

    const content = data.choices?.[0]?.message?.content ?? '';
    log.info('Fireworks RES', {
      model: request.model.id,
      contentChars: content.length,
      finishReason: data.choices?.[0]?.finish_reason,
      promptTokens: data.usage?.prompt_tokens,
      completionTokens: data.usage?.completion_tokens,
      contentPreview: content.slice(0, 200).replace(/\n/g, ' '),
    });

    return {
      content,
      usage: data.usage
        ? {
            inputTokens: data.usage.prompt_tokens,
            outputTokens: data.usage.completion_tokens,
          }
        : undefined,
      model: request.model.id,
      finishReason: data.choices?.[0]?.finish_reason ?? undefined,
    };
  }

  async stream(
    request: CompletionRequest,
    apiKey: string,
    onChunk: StreamChunkHandler
  ): Promise<CompletionResponse> {
    const body: Record<string, unknown> = {
      model: request.model.id,
      messages: request.messages,
      temperature: request.temperature ?? request.model.defaultTemperature,
      max_tokens: request.maxTokens ?? request.model.defaultMaxTokens,
      stream: true,
    };

    if (request.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const response = await fetch(FIREWORKS_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      log.error('Fireworks streaming error', { status: response.status, error: errorText });
      throw new Error(`Fireworks API error ${response.status}: ${errorText}`);
    }

    if (!response.body) {
      throw new Error('Fireworks response has no body');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;

          if (trimmed.startsWith('data: ')) {
            try {
              const jsonStr = trimmed.slice(6);
              const chunk = JSON.parse(jsonStr) as {
                choices?: [{ delta?: { content?: string }; finish_reason?: string }];
              };

              const text = chunk.choices?.[0]?.delta?.content ?? '';
              if (text) {
                fullContent += text;
                await onChunk(text, false);
              }
            } catch (e) {
              // Skip malformed SSE lines
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    await onChunk('', true);

    return {
      content: fullContent,
      model: request.model.id,
    };
  }
}
