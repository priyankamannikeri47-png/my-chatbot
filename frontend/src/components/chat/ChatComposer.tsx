import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUp, BookOpen, Globe, Square } from "lucide-react";
import type { AnswerLength, ReasoningMode, ResponseLanguage } from "../../types/index.ts";

interface ChatComposerProps {
  mode: ReasoningMode;
  language: ResponseLanguage;
  answerLength: AnswerLength;
  useKnowledge: boolean;
  isStreaming: boolean;
  onModeChange: (mode: ReasoningMode) => void;
  onLanguageChange: (language: ResponseLanguage) => void;
  onAnswerLengthChange: (length: AnswerLength) => void;
  onToggleKnowledge: () => void;
  onSend: (prompt: string) => void;
  onStop: () => void;
}

const MODE_OPTIONS: Array<{ id: ReasoningMode; label: string }> = [
  { id: "fast", label: "Fast" },
  { id: "balanced", label: "Balanced" },
  { id: "deep", label: "Deep" },
];

const LENGTH_OPTIONS: Array<{ id: AnswerLength; label: string }> = [
  { id: "short", label: "Short" },
  { id: "detailed", label: "Detailed" },
];

const LANGUAGE_OPTIONS: Array<{ id: ResponseLanguage; label: string; placeholder: string }> = [
  { id: "en", label: "English", placeholder: "Ask anything, explore everything..." },
  { id: "kn", label: "ಕನ್ನಡ", placeholder: "ಏನನ್ನಾದರೂ ಕೇಳಿ, ಎಲ್ಲವನ್ನೂ ಅನ್ವೇಷಿಸಿ..." },
  { id: "hi", label: "हिन्दी", placeholder: "कुछ भी पूछें, सब कुछ जानें..." },
];

export function ChatComposer({
  mode,
  language,
  answerLength,
  useKnowledge,
  isStreaming,
  onModeChange,
  onLanguageChange,
  onAnswerLengthChange,
  onToggleKnowledge,
  onSend,
  onStop,
}: ChatComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed || isStreaming) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const activeLang = LANGUAGE_OPTIONS.find((l) => l.id === language) || LANGUAGE_OPTIONS[0];

  return (
    <div className="px-3 sm:px-4 md:px-6 pb-3 sm:pb-4 pt-2 bg-gradient-to-t from-[var(--bg-canvas)] via-[var(--bg-canvas)] to-transparent shrink-0">
      <div className="mx-auto max-w-3xl min-w-0">
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 focus-within:border-[#4F6EF7]/60 focus-within:ring-2 focus-within:ring-[#4F6EF7]/15 transition-all">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={activeLang.placeholder}
            aria-label="Message input"
            className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none aivo-scroll max-h-44"
          />

          <div className="flex items-end justify-between gap-2 px-3 pb-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              {/* Language Selector: English / Kannada / Hindi */}
              <div className="inline-flex items-center gap-1 px-2 h-8 sm:h-7 rounded-lg bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-200">
                <Globe className="h-3.5 w-3.5 text-[#4F6EF7] shrink-0" />
                <select
                  value={language}
                  onChange={(e) => onLanguageChange(e.target.value as ResponseLanguage)}
                  aria-label="Response language"
                  className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer pr-1"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option
                      key={opt.id}
                      value={opt.id}
                      className="bg-white dark:bg-[#141926] text-slate-900 dark:text-slate-100"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Short / Detailed Answer Length Toggle */}
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/6"
                role="group"
                aria-label="Answer length"
              >
                {LENGTH_OPTIONS.map((opt) => {
                  const active = answerLength === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onAnswerLengthChange(opt.id)}
                      className={`px-2 py-1 min-h-[28px] sm:min-h-0 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? "bg-white dark:bg-[#1D2537] text-slate-950 dark:text-white shadow-xs"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Reasoning Mode Selector */}
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/6"
                role="group"
                aria-label="Response mode"
              >
                {MODE_OPTIONS.map((option) => {
                  const active = mode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onModeChange(option.id)}
                      className={`px-2 py-1 min-h-[28px] sm:min-h-0 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? "bg-white dark:bg-[#1D2537] text-slate-950 dark:text-white shadow-xs"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {/* Grounded knowledge context toggle */}
              <button
                type="button"
                onClick={onToggleKnowledge}
                aria-pressed={useKnowledge}
                title="Toggle Document Library context"
                className={`inline-flex items-center gap-1.5 h-8 sm:h-7 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border cursor-pointer ${
                  useKnowledge
                    ? "bg-[#4F6EF7]/12 text-[#3B5BDB] dark:text-[#86A0FF] border-[#4F6EF7]/30"
                    : "bg-transparent text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-white/6"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Context</span>
              </button>
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!value.trim()}
                aria-label="Send message"
                className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-[#4F6EF7] text-white hover:bg-[#3F5CE0] disabled:bg-slate-200 dark:disabled:bg-white/10 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-500 truncate">
          Enter to send · Shift + Enter for new line · {activeLang.label} ({answerLength})
        </p>
      </div>
    </div>
  );
}
