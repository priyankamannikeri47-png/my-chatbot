import crypto from "node:crypto";
import { getActiveRepository } from "../adapters/database/index.ts";
import { getActiveLLMProvider } from "../adapters/llm/index.ts";
import { ensureVectorIndexSeeded, getActiveVectorStore } from "../adapters/vector/index.ts";
import { HttpError } from "../middleware/errorHandler.ts";
import type {
  ChatMessage,
  CitationItem,
  ConversationDetail,
  ReasoningMode,
  VectorSearchMatch,
} from "../types/chat.ts";
import {
  buildSystemInstruction,
  deriveConversationTitle,
  type AnswerLength,
  type ResponseLanguage,
} from "./titleService.ts";

export interface StreamChatParams {
  userId: string;
  conversationId?: string;
  prompt: string;
  mode: ReasoningMode;
  language?: ResponseLanguage;
  answerLength?: AnswerLength;
  useKnowledge: boolean;
  /** Optional: edit/regenerate from an existing message ID (removes that message and subsequent ones before re-streaming) */
  replaceFromMessageId?: string;
  /** Optional: skip saving a duplicate user message (used when regenerating the latest assistant turn) */
  skipUserAppend?: boolean;
  preferredProvider?: "openai" | "gemini";
  historyFallback?: Array<{ role: "user" | "assistant"; content: string }>;
  signal?: AbortSignal;
}

export type ChatStreamEvent =
  | { type: "meta"; conversationId: string; userMessage: ChatMessage; title: string; mode: ReasoningMode; provider: string; ephemeral?: boolean }
  | { type: "citations"; citations: CitationItem[] }
  | { type: "delta"; text: string }
  | { type: "done"; assistantMessage: ChatMessage; conversation: ConversationDetail; ephemeral?: boolean }
  | { type: "error"; message: string; code?: string };

export async function* streamChatTurn(
  params: StreamChatParams,
): AsyncGenerator<ChatStreamEvent, void, unknown> {
  const repo = getActiveRepository();
  const provider = getActiveLLMProvider(params.preferredProvider);
  await ensureVectorIndexSeeded();
  const vectorStore = getActiveVectorStore();

  const language: ResponseLanguage = params.language || "en";
  const answerLength: AnswerLength = params.answerLength || "detailed";

  const prefs = await repo.getUserPreferences(params.userId);
  const saveHistory = prefs ? prefs.saveChatHistory !== false : true;

  let conversation = params.conversationId
    ? await repo.getConversation(params.conversationId)
    : null;

  if (conversation && conversation.userId && conversation.userId !== params.userId) {
    throw new HttpError(403, "You do not have access to this conversation.", "FORBIDDEN");
  }

  // Ephemeral / private mode (Privacy setting saveChatHistory = false)
  if (!saveHistory && !conversation) {
    const tempConvId = params.conversationId || `temp_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const tempTitle = deriveConversationTitle(params.prompt);
    const priorMessages: ChatMessage[] = (params.historyFallback || []).map((item, idx) => ({
      id: `hist_${idx}`,
      conversationId: tempConvId,
      role: item.role,
      content: item.content,
      createdAt: now,
    }));

    const userMessage: ChatMessage = {
      id: `msg_${crypto.randomUUID()}`,
      conversationId: tempConvId,
      userId: params.userId,
      role: "user",
      content: params.prompt,
      createdAt: now,
      mode: params.mode,
    };

    yield {
      type: "meta",
      conversationId: tempConvId,
      userMessage,
      title: tempTitle,
      mode: params.mode,
      provider: provider.id,
      ephemeral: true,
    };

    let contextMatches: VectorSearchMatch[] = [];
    if (params.useKnowledge) {
      contextMatches = await vectorStore.search(params.prompt, 3, params.userId);
      if (contextMatches.length > 0) {
        yield {
          type: "citations",
          citations: contextMatches.map((m) => ({
            documentId: m.documentId,
            title: m.title,
            excerpt: m.excerpt,
            score: m.score,
          })),
        };
      }
    }

    const systemInstruction = buildSystemInstruction(
      params.mode,
      params.useKnowledge,
      language,
      answerLength,
    );

    let assembledText = "";
    const llmStream = provider.streamChat({
      messages: params.skipUserAppend ? priorMessages.slice(0, -1) : priorMessages,
      userPrompt: params.prompt,
      mode: params.mode,
      systemInstruction,
      contextMatches,
      signal: params.signal,
    });

    for await (const event of llmStream) {
      if (params.signal?.aborted) break;
      if (event.type === "delta" && event.text) {
        assembledText += event.text;
        yield { type: "delta", text: event.text };
      }
    }

    const citations: CitationItem[] | undefined =
      contextMatches.length > 0
        ? contextMatches.map((m) => ({
            documentId: m.documentId,
            title: m.title,
            excerpt: m.excerpt,
            score: m.score,
          }))
        : undefined;

    const assistantMessage: ChatMessage = {
      id: `msg_${crypto.randomUUID()}`,
      conversationId: tempConvId,
      userId: params.userId,
      role: "assistant",
      content: assembledText.trim() || "(Response stopped before completion.)",
      createdAt: new Date().toISOString(),
      mode: params.mode,
      provider: provider.id,
      citations,
    };

    const allMessages = params.skipUserAppend
      ? [...priorMessages, assistantMessage]
      : [...priorMessages, userMessage, assistantMessage];

    yield {
      type: "done",
      ephemeral: true,
      assistantMessage,
      conversation: {
        id: tempConvId,
        userId: params.userId,
        title: tempTitle,
        mode: params.mode,
        pinned: false,
        createdAt: now,
        updatedAt: assistantMessage.createdAt,
        messageCount: allMessages.length,
        lastMessagePreview: assistantMessage.content.replace(/\s+/g, " ").trim().slice(0, 110),
        messages: allMessages,
      },
    };
    return;
  }

  // If editing or regenerating from a specific message, truncate from that message forward
  if (conversation && params.replaceFromMessageId) {
    const truncated = await repo.replaceMessagesFrom(
      conversation.id,
      params.replaceFromMessageId,
    );
    if (truncated) {
      conversation = truncated;
    }
  }

  const isFirstTurn = !conversation || conversation.messages.length === 0;

  if (!conversation) {
    conversation = await repo.createConversation({
      id: params.conversationId,
      userId: params.userId,
      title: deriveConversationTitle(params.prompt),
      mode: params.mode,
    });
  } else if (isFirstTurn && (conversation.title === "New conversation" || params.replaceFromMessageId)) {
    const newTitle = deriveConversationTitle(params.prompt);
    await repo.updateConversation(conversation.id, { title: newTitle, mode: params.mode });
    conversation.title = newTitle;
    conversation.mode = params.mode;
  } else if (conversation.mode !== params.mode) {
    await repo.updateConversation(conversation.id, { mode: params.mode });
    conversation.mode = params.mode;
  }

  const priorMessages: ChatMessage[] =
    conversation.messages.length > 0
      ? conversation.messages
      : (params.historyFallback || []).map((item, idx) => ({
          id: `hist_${idx}`,
          conversationId: conversation!.id,
          role: item.role,
          content: item.content,
          createdAt: new Date().toISOString(),
        }));

  let userMessage: ChatMessage;
  if (params.skipUserAppend && conversation.messages.length > 0) {
    userMessage = conversation.messages[conversation.messages.length - 1];
  } else {
    userMessage = await repo.appendMessage(conversation.id, {
      id: `msg_${crypto.randomUUID()}`,
      userId: params.userId,
      role: "user",
      content: params.prompt,
      createdAt: new Date().toISOString(),
      mode: params.mode,
    });
  }

  yield {
    type: "meta",
    conversationId: conversation.id,
    userMessage,
    title: conversation.title,
    mode: params.mode,
    provider: provider.id,
  };

  let contextMatches: VectorSearchMatch[] = [];
  if (params.useKnowledge) {
    contextMatches = await vectorStore.search(params.prompt, 3, params.userId);
    if (contextMatches.length > 0) {
      const citations: CitationItem[] = contextMatches.map((m) => ({
        documentId: m.documentId,
        title: m.title,
        excerpt: m.excerpt,
        score: m.score,
      }));
      yield { type: "citations", citations };
    }
  }

  const systemInstruction = buildSystemInstruction(
    params.mode,
    params.useKnowledge,
    language,
    answerLength,
  );

  let assembledText = "";
  let nextSessionId = conversation.providerSessionId;

  const llmStream = provider.streamChat({
    messages: params.skipUserAppend ? priorMessages.slice(0, -1) : priorMessages,
    userPrompt: params.prompt,
    mode: params.mode,
    systemInstruction,
    previousSessionId:
      params.useKnowledge || params.replaceFromMessageId || params.skipUserAppend
        ? undefined
        : conversation.providerSessionId,
    contextMatches,
    signal: params.signal,
  });

  for await (const event of llmStream) {
    if (params.signal?.aborted) {
      break;
    }
    if (event.type === "session" && event.sessionId) {
      nextSessionId = event.sessionId;
    } else if (event.type === "delta" && event.text) {
      assembledText += event.text;
      yield { type: "delta", text: event.text };
    } else if (event.type === "done" && event.sessionId) {
      nextSessionId = event.sessionId;
    }
  }

  if (nextSessionId && nextSessionId !== conversation.providerSessionId) {
    await repo.updateConversation(conversation.id, { providerSessionId: nextSessionId });
  }

  const citations: CitationItem[] | undefined =
    contextMatches.length > 0
      ? contextMatches.map((m) => ({
          documentId: m.documentId,
          title: m.title,
          excerpt: m.excerpt,
          score: m.score,
        }))
      : undefined;

  const assistantMessage = await repo.appendMessage(conversation.id, {
    id: `msg_${crypto.randomUUID()}`,
    userId: params.userId,
    role: "assistant",
    content: assembledText.trim() || "(Response stopped before completion.)",
    createdAt: new Date().toISOString(),
    mode: params.mode,
    provider: provider.id,
    citations,
  });

  const updatedConversation = await repo.getConversation(conversation.id);
  if (updatedConversation) {
    yield {
      type: "done",
      assistantMessage,
      conversation: updatedConversation,
    };
  }
}
