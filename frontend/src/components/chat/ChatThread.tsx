import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import type { ChatMessage, CitationItem } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { MessageBubble } from "./MessageBubble.tsx";

interface ChatThreadProps {
  messages: ChatMessage[];
  pendingUserMessage: ChatMessage | null;
  streamingContent: string;
  streamingCitations: CitationItem[];
  isStreaming: boolean;
  compact?: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onRegenerateLast: () => void;
  onEditMessage: (messageId: string, nextContent: string) => void;
  onDeleteMessage: (messageId: string) => void;
}

export function ChatThread({
  messages,
  pendingUserMessage,
  streamingContent,
  streamingCitations,
  isStreaming,
  compact = false,
  errorMessage,
  onClearError,
  onRegenerateLast,
  onEditMessage,
  onDeleteMessage,
}: ChatThreadProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollButton(distanceFromBottom > 140);
  };

  useEffect(() => {
    if (!showScrollButton) {
      bottomRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
    }
  }, [messages.length, pendingUserMessage, streamingContent, isStreaming, showScrollButton]);

  const scrollToBottom = () => {
    setShowScrollButton(false);
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const syntheticStreamingMessage: ChatMessage | null = isStreaming
    ? {
        id: "streaming-assistant",
        conversationId: pendingUserMessage?.conversationId || "pending",
        role: "assistant",
        content: streamingContent,
        createdAt: new Date().toISOString(),
        citations: streamingCitations,
      }
    : null;

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return i;
    }
    return -1;
  })();

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto aivo-scroll px-4 md:px-6 pt-6 pb-8"
      >
        <div className={`mx-auto max-w-3xl ${compact ? "space-y-4" : "space-y-7"}`}>
          {messages.map((msg, idx) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              showRegenerate={!isStreaming && idx === lastAssistantIdx}
              onRegenerate={onRegenerateLast}
              onEdit={msg.role === "user" ? onEditMessage : undefined}
              onDelete={onDeleteMessage}
              disableActions={isStreaming}
            />
          ))}

          {pendingUserMessage &&
            !messages.some((m) => m.id === pendingUserMessage.id) && (
              <MessageBubble message={pendingUserMessage} disableActions />
            )}

          {syntheticStreamingMessage && (
            <MessageBubble
              message={syntheticStreamingMessage}
              isStreaming
              citationsOverride={streamingCitations}
            />
          )}

          {errorMessage && (
            <AlertBanner tone="error" message={errorMessage} onDismiss={onClearError} />
          )}

          <div ref={bottomRef} className="h-1" />
        </div>
      </div>

      {showScrollButton && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Scroll to latest message"
          className="absolute bottom-4 right-4 sm:right-6 h-10 w-10 rounded-full bg-white dark:bg-[#192132] border border-slate-200 dark:border-white/12 text-slate-700 dark:text-slate-200 shadow-lg inline-flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
