/**
 * Anthropic Provider - Claude Messages API implementation
 *
 * Uses fetch to call Anthropic's Messages API directly (Workers-compatible).
 * Maps OpenAI-style chat messages to Anthropic's message format.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { AIProviderClient, CompletionRequest, CompletionResponse, StreamChunkHandler } from '../provider';
import { createLogger } from '../../logger';

const log = createLogger('AI:Anthropic');
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';

interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string;
}

export class AnthropicProvider implements AIProviderClient {
  readonly name = 'anthropic';

  isConfigured(env: Record<string, string | undefined>): boolean {
    return !!env.ANTHROPIC_API_KEY;
  }

  async complete(request: CompletionRequest, apiKey: string): Promise<CompletionResponse> {
    // Convert messages: system is a separate top-level field in Anthropic
    const systemMessage = request.messages.find((m) => m.role === 'system');
    const conversationMessages: AnthropicMessage[] = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const body: Record<string, unknown> = {
      model: request.model.id,
      max_tokens: request.maxTokens ?? request.model.defaultMaxTokens,
      temperature: request.temperature ?? request.model.defaultTemperature,
      messages: conversationMessages,
    };

    if (systemMessage) {
      body.system = systemMessage.content;
    }

    log.info('Anthropic REQ', {
      url: ANTHROPIC_API_URL,
      model: request.model.id,
      maxTokens: body.max_tokens,
      hasSystem: !!systemMessage,
      messageCount: conversationMessages.length,
    });

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      log.error('Anthropic API error', { status: response.status, error: errorText.slice(0, 500) });
      throw new Error(`Anthropic API error ${response.status}: ${errorText.slice(0, 500)}`);
    }

    const data = (await response.json()) as {
      content?: [{ type: string; text?: string }];
      usage?: { input_tokens: number; output_tokens: number };
      model?: string;
      stop_reason?: string;
    };

    const content = data.content?.[0]?.text ?? '';

    log.info('Anthropic RES', {
      model: data.model ?? request.model.id,
      contentChars: content.length,
      stopReason: data.stop_reason,
      promptTokens: data.usage?.input_tokens,
      completionTokens: data.usage?.output_tokens,
      contentPreview: content.slice(0, 200).replace(/\n/g, ' '),
    });

    return {
      content,
      usage: data.usage
        ? {
            inputTokens: data.usage.input_tokens,
            outputTokens: data.usage.output_tokens,
          }
        : undefined,
      model: data.model ?? request.model.id,
      finishReason: data.stop_reason ?? undefined,
    };
  }

  async stream(
    request: CompletionRequest,
    apiKey: string,
    onChunk: StreamChunkHandler
  ): Promise<CompletionResponse> {
    // Anthropic streaming uses SSE format similar to OpenAI
    const systemMessage = request.messages.find((m) => m.role === 'system');
    const conversationMessages: AnthropicMessage[] = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const body: Record<string, unknown> = {
      model: request.model.id,
      max_tokens: request.maxTokens ?? request.model.defaultMaxTokens,
      temperature: request.temperature ?? request.model.defaultTemperature,
      messages: conversationMessages,
      stream: true,
    };

    if (systemMessage) {
      body.system = systemMessage.content;
    }

    log.info('Anthropic STREAM REQ', {
      model: request.model.id,
      maxTokens: body.max_tokens,
    });

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      log.error('Anthropic streaming error', { status: response.status, error: errorText.slice(0, 500) });
      throw new Error(`Anthropic API error ${response.status}: ${errorText.slice(0, 500)}`);
    }

    if (!response.body) {
      throw new Error('Anthropic response has no body');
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
          if (!trimmed || !trimmed.startsWith('data: ')) continue;

          const jsonStr = trimmed.slice(6);
          if (jsonStr === '[DONE]') continue;

          try {
            const chunk = JSON.parse(jsonStr) as {
              type?: string;
              delta?: { text?: string };
            };

            if (chunk.type === 'content_block_delta' && chunk.delta?.text) {
              fullContent += chunk.delta.text;
              await onChunk(chunk.delta.text, false);
            }
          } catch {
            // Skip malformed SSE lines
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
