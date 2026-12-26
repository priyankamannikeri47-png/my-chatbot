import type { ChatMessage, ReasoningMode, VectorSearchMatch } from "../../types/chat.ts";

export interface LLMStreamRequest {
  messages: ChatMessage[];
  userPrompt: string;
  mode: ReasoningMode;
  systemInstruction: string;
  previousSessionId?: string;
  contextMatches?: VectorSearchMatch[];
  signal?: AbortSignal;
}

export interface LLMStreamEvent {
  type: "delta" | "session" | "done";
  text?: string;
  sessionId?: string;
  provider?: string;
}

export interface LLMProvider {
  readonly id: "gemini" | "openai";
  readonly displayName: string;
  isConfigured(): boolean;
  streamChat(request: LLMStreamRequest): AsyncGenerator<LLMStreamEvent, void, unknown>;
}
