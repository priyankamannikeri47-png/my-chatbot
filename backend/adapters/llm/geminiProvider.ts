import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.ts";
import type { ReasoningMode, ChatMessage, VectorSearchMatch } from "../../types/chat.ts";
import type { LLMProvider, LLMStreamEvent, LLMStreamRequest } from "./types.ts";

function buildContextualPrompt(
  userPrompt: string,
  contextMatches?: VectorSearchMatch[],
  transcriptHistory?: ChatMessage[],
): string {
  const parts: string[] = [];

  if (transcriptHistory && transcriptHistory.length > 0) {
    parts.push("Previous conversation context:");
    for (const msg of transcriptHistory.slice(-16)) {
      const label = msg.role === "user" ? "User" : "AIVO AI";
      parts.push(`${label}: ${msg.content}`);
    }
    parts.push("");
  }

  if (contextMatches && contextMatches.length > 0) {
    parts.push("Relevant workspace knowledge references (use when helpful and cite their title):");
    for (const item of contextMatches) {
      parts.push(`- [${item.title}] (${item.category}): ${item.excerpt}`);
    }
    parts.push("");
  }

  if (parts.length === 0) {
    return userPrompt;
  }

  parts.push(`User: ${userPrompt}`);
  return parts.join("\n");
}

function getThinkingConfig(_mode: ReasoningMode): { thinking_level: "low" } {
  return { thinking_level: "low" };
}

export class GeminiProvider implements LLMProvider {
  readonly id = "gemini" as const;
  readonly displayName = "Gemini Interactions API";

  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!this.client) {
      if (!this.isConfigured()) {
        throw new Error(
          "GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.",
        );
      }
      this.client = new GoogleGenAI({
        apiKey: env.geminiApiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
    return this.client;
  }

  isConfigured(): boolean {
    return env.geminiApiKey.length > 0 && env.geminiApiKey !== "MY_GEMINI_API_KEY";
  }

  async *streamChat(request: LLMStreamRequest): AsyncGenerator<LLMStreamEvent, void, unknown> {
    const ai = this.getClient();
    const promptInput = buildContextualPrompt(
      request.userPrompt,
      request.contextMatches,
      request.messages,
    );

    const contents = [];
    if (request.systemInstruction) {
      contents.push({ role: "user", parts: [{ text: `[System Instruction]\n${request.systemInstruction}` }] });
      contents.push({ role: "model", parts: [{ text: "Understood." }] });
    }

    if (request.messages && request.messages.length > 0) {
      for (const msg of request.messages.slice(-12)) {
        contents.push({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }],
        });
      }
    }

    contents.push({ role: "user", parts: [{ text: promptInput }] });

    let responseStream;
    try {
      responseStream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents,
      });
    } catch (error: unknown) {
      // Fallback to simpler single-prompt stream if multi-turn fails
      const fallbackPrompt = [
        request.systemInstruction ? `System: ${request.systemInstruction}` : "",
        promptInput,
      ]
        .filter(Boolean)
        .join("\n\n");

      responseStream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents: fallbackPrompt,
      });
    }

    for await (const chunk of responseStream) {
      if (request.signal?.aborted) {
        break;
      }
      const text = chunk.text;
      if (text) {
        yield {
          type: "delta",
          text,
          provider: this.id,
        };
      }
    }

    yield {
      type: "done",
      provider: this.id,
    };
  }
}
