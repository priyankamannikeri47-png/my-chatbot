import { env } from "../../config/env.ts";
import { GeminiProvider } from "./geminiProvider.ts";
import { OpenAIProvider } from "./openaiProvider.ts";
import type { LLMProvider } from "./types.ts";

const geminiProvider = new GeminiProvider();
const openaiProvider = new OpenAIProvider();

/**
 * Selects the active LLM provider on the backend:
 * - If LLM_PROVIDER=openai and OPENAI_API_KEY is configured -> OpenAI
 * - If OPENAI_API_KEY is configured and LLM_PROVIDER is unset/auto -> OpenAI
 * - If LLM_PROVIDER=openai explicitly without a key -> return OpenAI so a helpful error is shown
 * - Otherwise -> live Gemini Interactions API adapter (when GEMINI_API_KEY is configured)
 */
export function getActiveLLMProvider(requestedProvider?: "openai" | "gemini"): LLMProvider {
  if (requestedProvider === "openai") {
    return openaiProvider;
  }
  if (requestedProvider === "gemini") {
    return geminiProvider;
  }
  if (env.llmProvider === "openai") {
    return openaiProvider;
  }
  if (openaiProvider.isConfigured()) {
    return openaiProvider;
  }
  return geminiProvider;
}

export { geminiProvider, openaiProvider };
export type { LLMProvider, LLMStreamEvent, LLMStreamRequest } from "./types.ts";
