import { GoogleGenAI } from "@google/genai";
import { env, redactSecretFromMessage } from "../config/env.ts";
import { HttpError } from "../middleware/errorHandler.ts";

function hasGeminiKey(): boolean {
  return env.geminiApiKey.length > 0 && env.geminiApiKey !== "MY_GEMINI_API_KEY";
}

function hasOpenAIKey(): boolean {
  return env.openaiApiKey.length > 0 && env.openaiApiKey !== "MY_OPENAI_API_KEY";
}

export function getActiveEmbeddingInfo(): {
  provider: "openai" | "gemini" | "none";
  model: string;
} {
  if (env.embeddingProvider === "openai" || (env.embeddingProvider === "auto" && hasOpenAIKey())) {
    return hasOpenAIKey()
      ? { provider: "openai", model: "text-embedding-3-small" }
      : { provider: "none", model: "text-embedding-3-small (unconfigured)" };
  }

  if (hasGeminiKey()) {
    return { provider: "gemini", model: "gemini-embedding-2" };
  }

  if (hasOpenAIKey()) {
    return { provider: "openai", model: "text-embedding-3-small" };
  }

  return { provider: "none", model: "none" };
}

export async function embedTexts(
  texts: string[],
  dimensions?: number,
): Promise<{ vectors: number[][]; model: string }> {
  const cleanTexts = texts.map((t) => t.trim()).filter(Boolean);
  if (cleanTexts.length === 0) {
    return { vectors: [], model: "none" };
  }

  const info = getActiveEmbeddingInfo();
  const targetDimensions = dimensions ?? env.embeddingDimensions;

  if (info.provider === "none") {
    throw new HttpError(
      503,
      "No embedding API key is configured. Add GEMINI_API_KEY or OPENAI_API_KEY in Settings > Secrets to generate embeddings for Pinecone.",
      "MISSING_API_KEY",
    );
  }

  if (info.provider === "openai") {
    try {
      const response = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: info.model,
          input: cleanTexts,
          ...(targetDimensions ? { dimensions: targetDimensions } : {}),
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(body?.error?.message || `OpenAI embeddings request failed (${response.status})`);
      }

      const data = (await response.json()) as {
        data?: Array<{ embedding?: number[]; index?: number }>;
      };
      const vectors = (data.data || [])
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
        .map((item) => item.embedding || []);

      if (vectors.length !== cleanTexts.length || vectors.some((v) => v.length === 0)) {
        throw new Error("OpenAI returned incomplete embedding vectors.");
      }
      return { vectors, model: info.model };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "OpenAI embedding generation failed.";
      throw new HttpError(502, redactSecretFromMessage(msg), "EMBEDDING_ERROR");
    }
  }

  // Gemini Embeddings (`gemini-embedding-2`)
  try {
    const ai = new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const result = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents: cleanTexts,
      ...(targetDimensions ? { config: { outputDimensionality: targetDimensions } } : {}),
    });

    const vectors = (result.embeddings || []).map((entry) => entry.values || []);
    if (vectors.length !== cleanTexts.length || vectors.some((v) => v.length === 0)) {
      throw new Error("Gemini returned incomplete embedding vectors.");
    }
    return { vectors, model: info.model };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gemini embedding generation failed.";
    throw new HttpError(502, redactSecretFromMessage(msg), "EMBEDDING_ERROR");
  }
}

export async function embedQuery(
  query: string,
  dimensions?: number,
): Promise<{ vector: number[]; model: string }> {
  const { vectors, model } = await embedTexts([query], dimensions);
  return { vector: vectors[0] || [], model };
}
