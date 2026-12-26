import { useState } from "react";
import { Check, Copy, FileText, RefreshCw, RotateCcw } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface SummarizerWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const FORMATS = [
  "Bullet Points",
  "Executive Summary",
  "One-Paragraph TL;DR",
  "Key Takeaways & Action Items",
];
const LENGTHS = ["Brief", "Balanced", "Comprehensive"];
const LANGUAGES = ["Same as source", "English", "Kannada", "Hindi"];

const SAMPLE_ARTICLE = `Quarterly Platform Review: Over the past 90 days, customer support teams handled 14,200 inbound conversations with a median first-response time of 48 seconds—down from 2 minutes 15 seconds in Q1. Self-service resolution climbed from 31% to 54% after deploying structured knowledge retrieval across onboarding guides and billing FAQs. Remaining friction points center on PDF invoice parsing for multi-currency enterprise accounts and localized Kannada/Hindi voice prompts during peak evening hours. Next quarter priorities include automating multi-currency invoice verification, expanding bilingual voice templates, and cutting API p95 latency below 350ms.`;

export function SummarizerWorkspace({ onNavigate }: SummarizerWorkspaceProps) {
  const { status } = useToolsStatus();
  const [format, setFormat] = useState("Bullet Points");
  const [length, setLength] = useState("Balanced");
  const [language, setLanguage] = useState("Same as source");
  const [focus, setFocus] = useState("");
  const [sourceText, setSourceText] = useState("");

  const [summary, setSummary] = useState("");
  const [stats, setStats] = useState<{
    originalWords: number;
    summaryWords: number;
    reductionPercent: number;
    provider: string;
  } | null>(null);
  const [variation, setVariation] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSummarize = async (nextVariation = 0) => {
    const trimmed = sourceText.trim();
    if (!trimmed || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const res = await aivoApi.runSummarizerTool({
        text: trimmed,
        format,
        length,
        language,
        focus: focus.trim() || undefined,
        variation: nextVariation,
      });
      setSummary(res.summary);
      setStats({
        originalWords: res.originalWords,
        summaryWords: res.summaryWords,
        reductionPercent: res.reductionPercent,
        provider: res.provider,
      });
      setVariation(nextVariation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to summarize text.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setFormat("Bullet Points");
    setLength("Balanced");
    setLanguage("Same as source");
    setFocus("");
    setSourceText("");
    setSummary("");
    setStats(null);
    setVariation(0);
    setError(null);
  };

  const handleCopy = async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const sourceWords = sourceText.trim() ? sourceText.trim().split(/\s+/).length : 0;

  const serviceNotice =
    status && !status.textAi.ready
      ? {
          tone: "warning" as const,
          title: "AI summarization service requires configuration",
          detail: status.textAi.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="summarizer"
      title="AI Summarizer"
      description="Condense long articles, meeting transcripts, or research notes into clear, accurate summaries."
      serviceTag={status?.textAi.ready ? `Connected (${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"})` : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input Text & Options */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSummarize(0);
          }}
          className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sum-format"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Summary format
              </label>
              <select
                id="sum-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sum-lang"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Output language
              </label>
              <select
                id="sum-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Detail level
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Summary length">
                {LENGTHS.map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => setLength(len)}
                    className={`min-h-[38px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      length === len
                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-950"
                        : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="sum-focus"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Focus area (optional)
              </label>
              <input
                id="sum-focus"
                type="text"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g., Metrics, risks, next steps"
                className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="sum-source"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Source text
              </label>
              <div className="flex items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                <span>{sourceWords} words</span>
                <button
                  type="button"
                  onClick={() => setSourceText(SAMPLE_ARTICLE)}
                  className="min-h-[32px] sm:min-h-0 inline-flex items-center text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline cursor-pointer"
                >
                  Load sample text
                </button>
              </div>
            </div>
            <textarea
              id="sum-source"
              rows={9}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste an article, transcript, email thread, or research excerpt to summarize..."
              className="w-full rounded-xl p-3.5 text-sm leading-relaxed bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7] resize-y aivo-scroll"
            />
          </div>

          {error && (
            <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/6">
            <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
            <Button type="submit" variant="primary" disabled={isLoading || !sourceText.trim()}>
              <FileText className="h-4 w-4" />
              <span>{isLoading ? "Summarizing..." : "Generate summary"}</span>
            </Button>
          </div>
        </form>

        {/* Right: Summary Result */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 md:p-6 min-h-[460px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-white/6">
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {stats ? (
                <>
                  <span>{stats.originalWords} → {stats.summaryWords} words</span>
                  <span aria-hidden="true"> · </span>
                  <span>{stats.reductionPercent}% shorter</span>
                </>
              ) : (
                <span>Summary output</span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!summary || isLoading}
                onClick={() => void runSummarize(variation + 1)}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span>Regenerate</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!summary}
                onClick={() => void handleCopy()}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
          </div>

          <div className="flex-1 min-w-0 aivo-break-anywhere">
            {isLoading ? (
              <LoadingSkeleton variant="lines" count={4} />
            ) : summary ? (
              <MarkdownView content={summary} />
            ) : (
              <div className="h-full min-h-[300px] flex items-center justify-center">
                <EmptyState
                  compact
                  icon={<FileText className="h-5 w-5" />}
                  title="Ready to summarize"
                  description="Paste your source text and click Generate summary to distill key insights."
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </ToolWorkspaceShell>
  );
}
