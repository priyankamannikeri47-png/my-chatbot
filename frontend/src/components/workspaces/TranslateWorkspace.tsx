import { useState } from "react";
import { ArrowLeftRight, Check, Copy, Languages, RefreshCw, RotateCcw, Volume2 } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface TranslateWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const SOURCE_LANGS = [
  "Auto-detect",
  "English",
  "Kannada",
  "Hindi",
  "Spanish",
  "French",
  "German",
  "Japanese",
  "Chinese (Simplified)",
  "Korean",
  "Arabic",
  "Portuguese",
  "Italian",
  "Dutch",
  "Russian",
  "Turkish",
];

const TARGET_LANGS = SOURCE_LANGS.filter((l) => l !== "Auto-detect");
const TONES = ["Natural", "Formal", "Casual", "Concise", "Technical"];

export function TranslateWorkspace({ onNavigate }: TranslateWorkspaceProps) {
  const { status } = useToolsStatus();
  const [sourceLang, setSourceLang] = useState("Auto-detect");
  const [targetLang, setTargetLang] = useState("Kannada");
  const [tone, setTone] = useState("Natural");
  const [sourceText, setSourceText] = useState("");
  const [translation, setTranslation] = useState("");
  const [provider, setProvider] = useState("");
  const [variation, setVariation] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSwap = () => {
    if (sourceLang === "Auto-detect") return;
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
    setSourceText(translation);
    setTranslation(sourceText);
  };

  const handleTranslate = async (nextVariation = 0) => {
    if (!sourceText.trim() || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const result = await aivoApi.translateText({
        text: sourceText.trim(),
        sourceLang,
        targetLang,
        tone,
        variation: nextVariation,
      });
      setTranslation(result.translation);
      setProvider(result.provider || "");
      setVariation(nextVariation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setSourceLang("Auto-detect");
    setTargetLang("Kannada");
    setTone("Natural");
    setSourceText("");
    setTranslation("");
    setProvider("");
    setVariation(0);
    setError(null);
  };

  const handleCopy = async () => {
    if (!translation) return;
    try {
      await navigator.clipboard.writeText(translation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSpeak = () => {
    if (!translation || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(translation);
    if (targetLang === "Kannada") utterance.lang = "kn-IN";
    else if (targetLang === "Hindi") utterance.lang = "hi-IN";
    else if (targetLang === "English") utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const serviceNotice =
    status && !status.textAi.ready
      ? {
          tone: "warning" as const,
          title: "AI translation service requires configuration",
          detail: status.textAi.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="translate"
      title="AI Translation Assistant"
      description="Translate fluently across English, Kannada, Hindi, and global languages while controlling tone and clarity."
      serviceTag={status?.textAi.ready ? `Connected (${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"})` : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
      headerActions={
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Translation tone">
          {TONES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTone(t)}
              className={`px-2.5 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tone === t
                  ? "bg-[#4F6EF7] text-white"
                  : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      }
    >
      {/* Language bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={sourceLang}
          onChange={(e) => setSourceLang(e.target.value)}
          aria-label="Source language"
          className="flex-1 min-w-[140px] h-10 px-3 rounded-xl text-sm font-medium bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
        >
          {SOURCE_LANGS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleSwap}
          disabled={sourceLang === "Auto-detect"}
          title="Swap languages"
          aria-label="Swap languages"
          className="h-10 w-10 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121722] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#4F6EF7] disabled:opacity-40 cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>

        <select
          value={targetLang}
          onChange={(e) => setTargetLang(e.target.value)}
          aria-label="Target language"
          className="flex-1 min-w-[140px] h-10 px-3 rounded-xl text-sm font-medium bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
        >
          {TARGET_LANGS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {/* Dual Pane Editor */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-4 flex flex-col gap-3">
          <textarea
            rows={9}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Enter or paste text to translate..."
            aria-label="Source text to translate"
            className="w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none aivo-scroll"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/6">
            <span className="text-xs text-slate-400 tabular-nums">
              {sourceText.length} chars
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleTranslate(0)}
                disabled={isLoading || !sourceText.trim()}
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{isLoading ? "Translating..." : "Generate translation"}</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-[#0F141F] border border-slate-200 dark:border-white/10 p-4 flex flex-col gap-3 min-h-[260px]">
          <div className="flex-1 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap overflow-y-auto aivo-scroll min-w-0 aivo-break-anywhere">
            {isLoading ? (
              <LoadingSkeleton variant="lines" count={3} />
            ) : translation ? (
              translation
            ) : (
              <div className="h-full min-h-[180px] flex items-center justify-center">
                <EmptyState
                  compact
                  icon={<Languages className="h-5 w-5" />}
                  title="Translation ready"
                  description="Enter source text on the left and click Generate translation."
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/6">
            <span className="text-[11px] text-slate-400 capitalize">
              {provider ? `${provider} · ${targetLang}` : targetLang}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSpeak}
                disabled={!translation}
                title="Listen to translation"
                aria-label="Listen to translation"
                className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/8 disabled:opacity-35 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleTranslate(variation + 1)}
                disabled={!translation || isLoading || !sourceText.trim()}
                aria-label="Regenerate translation"
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/8 disabled:opacity-35 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span>Regenerate</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!translation}
                aria-label="Copy translation"
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/8 disabled:opacity-35 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}
    </ToolWorkspaceShell>
  );
}
