import { useCallback, useRef, useState } from "react";
import { aivoApi } from "../services/api.ts";
import type {
  AnswerLength,
  ChatMessage,
  CitationItem,
  ConversationDetail,
  ReasoningMode,
  ResponseLanguage,
} from "../types/index.ts";

interface SendMessageOptions {
  conversationId: string | null;
  prompt: string;
  mode: ReasoningMode;
  language: ResponseLanguage;
  answerLength: AnswerLength;
  useKnowledge: boolean;
  replaceFromMessageId?: string;
  skipUserAppend?: boolean;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  onConversationReady: (detail: ConversationDetail, options?: { ephemeral?: boolean }) => void;
  onRefreshList: () => Promise<void>;
}

export function useChatStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [streamingCitations, setStreamingCitations] = useState<CitationItem[]>([]);
  const [pendingUserMessage, setPendingUserMessage] = useState<ChatMessage | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const sendMessage = useCallback(async (options: SendMessageOptions) => {
    const trimmed = options.prompt.trim();
    if (!trimmed || isStreaming) return;

    setErrorMessage(null);
    setStreamingContent("");
    setStreamingCitations([]);
    setIsStreaming(true);

    if (!options.skipUserAppend) {
      const tempUser: ChatMessage = {
        id: `temp_user_${Date.now()}`,
        conversationId: options.conversationId || "pending",
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
        mode: options.mode,
      };
      setPendingUserMessage(tempUser);
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let streamError: string | null = null;

    try {
      await aivoApi.streamChat(
        {
          conversationId: options.conversationId || undefined,
          prompt: trimmed,
          mode: options.mode,
          language: options.language,
          answerLength: options.answerLength,
          useKnowledge: options.useKnowledge,
          replaceFromMessageId: options.replaceFromMessageId,
          skipUserAppend: options.skipUserAppend,
          history: options.history,
        },
        {
          onMeta: (meta) => {
            if (!options.skipUserAppend) {
              setPendingUserMessage(meta.userMessage);
            }
          },
          onCitations: (citations) => {
            setStreamingCitations(citations);
          },
          onDelta: (text) => {
            setStreamingContent((prev) => prev + text);
          },
          onDone: (done) => {
            options.onConversationReady(done.conversation, { ephemeral: Boolean(done.ephemeral) });
            setPendingUserMessage(null);
            setStreamingContent("");
            setStreamingCitations([]);
            if (!done.ephemeral) {
              void options.onRefreshList();
            }
          },
          onError: (msg) => {
            streamError = msg;
            setErrorMessage(msg);
          },
        },
        controller.signal,
      );

      if (streamError) {
        setPendingUserMessage(null);
        setStreamingContent("");
      }
    } catch (error) {
      if ((error as Error)?.name === "AbortError") {
        // User stopped generation cleanly
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to send message. Please try again.",
        );
      }
      setPendingUserMessage(null);
      setStreamingContent("");
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }, [isStreaming]);

  return {
    isStreaming,
    streamingContent,
    streamingCitations,
    pendingUserMessage,
    errorMessage,
    sendMessage,
    stopGeneration,
    clearError,
  };
}
