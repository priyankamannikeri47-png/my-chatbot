import { useState } from "react";
import { BookOpen, Check, Copy, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { AivoLogo } from "../brand/AivoLogo.tsx";
import { AivoTypingWave } from "../common/LoadingSkeleton.tsx";
import type { ChatMessage, CitationItem } from "../../types/index.ts";
import { MarkdownView } from "./MarkdownView.tsx";

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  citationsOverride?: CitationItem[];
  onRegenerate?: () => void;
  showRegenerate?: boolean;
  onEdit?: (messageId: string, nextContent: string) => void;
  onDelete?: (messageId: string) => void;
  disableActions?: boolean;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function MessageBubble({
  message,
  isStreaming = false,
  citationsOverride,
  onRegenerate,
  showRegenerate = false,
  onEdit,
  onDelete,
  disableActions = false,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !onEdit) return;
    setIsEditing(false);
    onEdit(message.id, trimmed);
  };

  if (message.role === "user") {
    return (
      <div className="group flex justify-end aivo-enter">
        <div className="max-w-[88%] md:max-w-[76%] w-full flex flex-col items-end">
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="w-full space-y-2.5">
              <textarea
                rows={3}
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Edit message"
                className="w-full rounded-2xl px-4 py-3 text-[15px] leading-relaxed bg-white dark:bg-[#141A27] border border-[#4F6EF7] text-slate-900 dark:text-slate-100 focus:outline-none resize-y aivo-scroll"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex items-center gap-1 h-8 px-3.5 rounded-lg text-xs font-semibold bg-[#4F6EF7] text-white hover:bg-[#3F5CE0] disabled:opacity-45 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save & send
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="rounded-2xl rounded-br-md px-4 py-3 bg-[#4F6EF7] text-white text-[15px] leading-relaxed whitespace-pre-wrap aivo-break-anywhere max-w-full">
                {message.content}
              </div>

              <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-slate-400 tabular-nums">
                {!disableActions && !message.id.startsWith("temp_") && (
                  <div className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity mr-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      title="Copy message"
                      aria-label="Copy message"
                      className="h-8 w-8 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(message.content);
                          setIsEditing(true);
                        }}
                        title="Edit message"
                        aria-label="Edit message"
                        className="h-8 w-8 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(message.id)}
                        title="Delete message"
                        aria-label="Delete message"
                        className="h-8 w-8 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
                <span>You</span>
                <span aria-hidden="true">·</span>
                <span>{formatTime(message.createdAt)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const activeCitations = citationsOverride ?? message.citations ?? [];
  const waitingForFirstToken = isStreaming && message.content.trim().length === 0;

  return (
    <div className="group flex items-start gap-3 sm:gap-3.5 min-w-0 max-w-full aivo-enter">
      <div className="mt-0.5 shrink-0">
        <AivoLogo size={30} showWordmark={false} />
      </div>

      <div className="min-w-0 flex-1 overflow-x-hidden">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
            AIVO AI
          </span>
          {message.provider && (
            <>
              <span aria-hidden="true">·</span>
              <span className="capitalize">
                {message.provider === "openai" ? "OpenAI" : "Gemini"}
              </span>
            </>
          )}
          {message.mode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{message.mode}</span>
            </>
          )}
          {!isStreaming && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatTime(message.createdAt)}</span>
            </>
          )}
        </div>

        {waitingForFirstToken ? (
          <AivoTypingWave label="Thinking..." />
        ) : (
          <MarkdownView content={message.content} isStreaming={isStreaming} />
        )}

        {activeCitations.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/8">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Referenced workspace context</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              {activeCitations.map((cite, idx) => (
                <span key={`${cite.documentId}-${idx}`} className="inline-flex items-center gap-1.5">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{cite.title}</span>
                  {idx < activeCitations.length - 1 && (
                    <span className="text-slate-400" aria-hidden="true">·</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {!isStreaming && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy response"
              className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>

            {showRegenerate && onRegenerate && !disableActions && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="Regenerate response"
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-white/8 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            {onDelete && !disableActions && (
              <button
                type="button"
                onClick={() => onDelete(message.id)}
                aria-label="Delete response"
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
