import { useState } from "react";
import { Check, Copy, ExternalLink, Globe, RefreshCw, RotateCcw, Search } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface SearchWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const RESPONSE_FORMATS = ["Direct Synthesis", "Research Briefing", "Comparison & Pros/Cons"];

const SAMPLE_QUERIES = [
  "Latest advances in open-weight AI models",
  "Current Node.js LTS version and release notes",
  "Best practices for vector database indexing in production",
];

export function SearchWorkspace({ onNavigate }: SearchWorkspaceProps) {
  const { status } = useToolsStatus();
  const [query, setQuery] = useState("");
  const [format, setFormat] = useState("Direct Synthesis");
  const [lastQuery, setLastQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Array<{ url: string; title: string }>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (text: string, selectedFormat = format) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    setQuery(trimmed);
    setLastQuery(trimmed);
    setError(null);
    setIsLoading(true);
    setSources([]);
    try {
      const result = await aivoApi.runWebSearch(trimmed, selectedFormat);
      setAnswer(result.answer);
      setSources(result.sources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Web search failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setQuery("");
    setLastQuery("");
    setFormat("Direct Synthesis");
    setAnswer("");
    setSources([]);
    setError(null);
  };

  const handleCopy = async () => {
    if (!answer) return;
    try {
      const sourcesFooter =
        sources.length > 0
          ? `\n\nSources:\n${sources.map((s) => `- ${s.title}: ${s.url}`).join("\n")}`
          : "";
      await navigator.clipboard.writeText(`${answer}${sourcesFooter}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const serviceNotice =
    status && !status.webSearch.ready
      ? {
          tone: "warning" as const,
          title: "Google Search Grounding requires configuration",
          detail: status.webSearch.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="search"
      title="AI Web Search"
      description="Synthesize up-to-date answers grounded in live Google Search results with clickable source links."
      serviceTag={status?.webSearch.ready ? "Google Search Grounding ready" : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
      maxWidthClass="max-w-4xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="web-search-query"
            className="text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Search query
          </label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Search output format">
            {RESPONSE_FORMATS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFormat(item)}
                className={`px-2.5 min-h-[36px] sm:min-h-0 sm:py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  format === item
                    ? "bg-[#4F6EF7] text-white"
                    : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="web-search-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search live web topics, releases, news, or research..."
              className="w-full h-11 pl-10 pr-4 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button type="button" variant="ghost" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
            <Button variant="primary" type="submit" disabled={isLoading || !query.trim()}>
              {isLoading ? "Searching..." : "Generate answer"}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
          {SAMPLE_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => void runSearch(sample)}
              className="min-h-[32px] sm:min-h-0 text-left hover:text-cyan-600 dark:hover:text-cyan-400 hover:underline underline-offset-4 cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
      )}

      {isLoading && (
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-6">
          <LoadingSkeleton variant="lines" count={4} />
        </div>
      )}

      {!isLoading && !answer && (
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10">
          <EmptyState
            compact
            icon={<Globe className="h-5 w-5" />}
            title="Ready to search the web"
            description="Enter a query above or try one of the sample topics to synthesize live web results with citations."
          />
        </div>
      )}

      {!isLoading && answer && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/6">
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate min-w-0 flex-1">
                {format} · {lastQuery}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!lastQuery || isLoading}
                  onClick={() => void runSearch(lastQuery, format)}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                  <span>Regenerate</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopy()}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </Button>
              </div>
            </div>

            <div className="min-w-0 aivo-break-anywhere">
              <MarkdownView content={answer} />
            </div>
          </div>

          {sources.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                Sources ({sources.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sources.map((source) => (
                  <a
                    key={source.url}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 border border-slate-200 dark:border-white/8 hover:border-cyan-500/50 transition-colors text-xs"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {source.title}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </ToolWorkspaceShell>
  );
}
