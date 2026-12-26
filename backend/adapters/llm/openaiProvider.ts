import { env } from "../../config/env.ts";
import type { ChatMessage, ReasoningMode, VectorSearchMatch } from "../../types/chat.ts";
import type { LLMProvider, LLMStreamEvent, LLMStreamRequest } from "./types.ts";

interface OpenAIChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function buildOpenAIMessages(request: LLMStreamRequest): OpenAIChatMessage[] {
  const messages: OpenAIChatMessage[] = [];

  let systemContent = request.systemInstruction;
  if (request.contextMatches && request.contextMatches.length > 0) {
    const contextBlock = request.contextMatches
      .map((item) => `- [${item.title}] (${item.category}): ${item.excerpt}`)
      .join("\n");
    systemContent += `\n\nRelevant workspace knowledge references (use when helpful and cite their title):\n${contextBlock}`;
  }

  messages.push({ role: "system", content: systemContent });

  for (const msg of request.messages.slice(-16)) {
    if (msg.role === "user" || msg.role === "assistant") {
      messages.push({ role: msg.role, content: msg.content });
    }
  }

  messages.push({ role: "user", content: request.userPrompt });
  return messages;
}

function getMaxTokensForMode(mode: ReasoningMode): number {
  if (mode === "fast") return 420;
  if (mode === "deep") return 2200;
  return 1024;
}

/**
 * Full server-side OpenAI Chat Completions streaming provider.
 * Uses process.env.OPENAI_API_KEY exclusively on the backend.
 */
export class OpenAIProvider implements LLMProvider {
  readonly id = "openai" as const;
  readonly displayName = "OpenAI API";

  isConfigured(): boolean {
    return (
      env.openaiApiKey.length > 0 &&
      env.openaiApiKey !== "MY_OPENAI_API_KEY"
    );
  }

  async *streamChat(request: LLMStreamRequest): AsyncGenerator<LLMStreamEvent, void, unknown> {
    if (!this.isConfigured()) {
      throw new Error(
        "OpenAI API is not configured yet. Add OPENAI_API_KEY in Settings > Secrets on the server to enable OpenAI responses.",
      );
    }

    const messages = buildOpenAIMessages(request);

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiModel,
        messages,
        max_tokens: getMaxTokensForMode(request.mode),
        stream: true,
      }),
      signal: request.signal,
    });

    if (!response.ok) {
      let detail = "";
      try {
        const errJson = (await response.json()) as { error?: { message?: string } };
        detail = errJson?.error?.message || "";
      } catch {
        // Ignore parse failure
      }
      if (response.status === 401) {
        throw new Error(
          "The configured OPENAI_API_KEY was rejected (401). Please verify it in Settings > Secrets.",
        );
      }
      if (response.status === 429) {
        throw new Error(
          "OpenAI rate limit or quota reached (429). Please wait a moment or check your billing quota.",
        );
      }
      throw new Error(
        detail || `OpenAI API request failed with status ${response.status}.`,
      );
    }

    if (!response.body) {
      throw new Error("OpenAI streaming response body was unavailable.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      if (request.signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") {
          yield { type: "done", provider: this.id };
          return;
        }
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const text = parsed.choices?.[0]?.delta?.content;
          if (typeof text === "string" && text.length > 0) {
            yield { type: "delta", text, provider: this.id };
          }
        } catch {
          // Skip malformed SSE chunk
        }
      }
    }

    yield { type: "done", provider: this.id };
  }
}

export type { ChatMessage, VectorSearchMatch };
