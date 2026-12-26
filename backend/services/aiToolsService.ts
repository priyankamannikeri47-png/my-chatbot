import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.ts";
import { HttpError } from "../middleware/errorHandler.ts";

interface TextToolParams {
  systemInstruction: string;
  userPrompt: string;
  maxTokens?: number;
}

interface VisionToolParams {
  systemInstruction: string;
  prompt: string;
  mimeType: string;
  base64Data: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

function hasOpenAIKey(): boolean {
  return env.openaiApiKey.length > 0 && env.openaiApiKey !== "MY_OPENAI_API_KEY";
}

function createGeminiClient(): GoogleGenAI {
  if (!env.geminiApiKey || env.geminiApiKey === "MY_GEMINI_API_KEY") {
    throw new HttpError(
      503,
      "AI API is not configured. Add OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets.",
      "MISSING_API_KEY",
    );
  }
  return new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function callOpenAICompletions(
  messages: Array<Record<string, unknown>>,
  maxTokens = 1600,
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.openaiModel,
      messages,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    let message = `OpenAI API request failed (${response.status}).`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) message = errJson.error.message;
    } catch {
      // Ignore parse error
    }
    throw new HttpError(response.status, message, "OPENAI_ERROR");
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || "";
}

export async function runTextAnalysis(params: TextToolParams): Promise<{ text: string; provider: string }> {
  if (hasOpenAIKey() || env.llmProvider === "openai") {
    if (!hasOpenAIKey()) {
      throw new HttpError(
        503,
        "OPENAI_API_KEY is not configured. Add it in Settings > Secrets or unset LLM_PROVIDER=openai.",
        "MISSING_API_KEY",
      );
    }
    const text = await callOpenAICompletions(
      [
        { role: "system", content: params.systemInstruction },
        { role: "user", content: params.userPrompt },
      ],
      params.maxTokens ?? 1600,
    );
    return { text, provider: "openai" };
  }

  const ai = createGeminiClient();
  const interaction = await ai.interactions.create({
    model: env.geminiModel,
    input: params.userPrompt,
    system_instruction: params.systemInstruction,
    store: false,
  });

  return {
    text: interaction.output_text?.trim() || "",
    provider: "gemini",
  };
}

export async function runVisionAnalysis(
  params: VisionToolParams,
): Promise<{ text: string; provider: string }> {
  if (hasOpenAIKey() || env.llmProvider === "openai") {
    if (!hasOpenAIKey()) {
      throw new HttpError(
        503,
        "OPENAI_API_KEY is not configured. Add it in Settings > Secrets or unset LLM_PROVIDER=openai.",
        "MISSING_API_KEY",
      );
    }

    const historyMessages = (params.history || []).slice(-8).map((item) => ({
      role: item.role,
      content: item.content,
    }));

    const text = await callOpenAICompletions(
      [
        { role: "system", content: params.systemInstruction },
        ...historyMessages,
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: {
                url: `data:${params.mimeType};base64,${params.base64Data}`,
              },
            },
            {
              type: "text",
              text: params.prompt,
            },
          ],
        },
      ],
      1600,
    );
    return { text, provider: "openai" };
  }

  const ai = createGeminiClient();
  const historyBlock =
    params.history && params.history.length > 0
      ? `Prior visual Q&A context:\n${params.history
          .slice(-8)
          .map((h) => `${h.role === "user" ? "User" : "AIVO AI"}: ${h.content}`)
          .join("\n")}\n\n`
      : "";

  const interaction = await ai.interactions.create({
    model: env.geminiModel,
    input: [
      {
        type: "image",
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: "text",
        text: `${historyBlock}${params.prompt}`,
      },
    ],
    system_instruction: params.systemInstruction,
    store: false,
  });

  return {
    text: interaction.output_text?.trim() || "",
    provider: "gemini",
  };
}
