import { useState } from "react";
import { Check, Code2, Copy, RefreshCw, RotateCcw } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface CodingWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const LANGUAGES = ["Auto", "TypeScript", "JavaScript", "React", "Python", "Node.js", "SQL", "Go", "Rust", "Java"];
const TASKS = ["Write", "Debug", "Refactor", "Explain", "Unit Tests"];

export function CodingWorkspace({ onNavigate }: CodingWorkspaceProps) {
  const { status } = useToolsStatus();
  const [language, setLanguage] = useState("TypeScript");
  const [task, setTask] = useState("Write");
  const [detailLevel, setDetailLevel] = useState<"detailed" | "concise">("detailed");
  const [prompt, setPrompt] = useState("");
  const [codeContext, setCodeContext] = useState("");
  const [output, setOutput] = useState("");
  const [provider, setProvider] = useState("");
  const [variation, setVariation] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCodeTask = async (nextVariation = 0) => {
    const trimmed = prompt.trim();
    if (!trimmed || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const res = await aivoApi.runCodingTool({
        prompt: trimmed,
        task,
        language,
        codeContext: codeContext.trim() || undefined,
        detailLevel,
        variation: nextVariation,
      });
      setOutput(res.result);
      setProvider(res.provider);
      setVariation(nextVariation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Coding request failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setLanguage("TypeScript");
    setTask("Write");
    setDetailLevel("detailed");
    setPrompt("");
    setCodeContext("");
    setOutput("");
    setProvider("");
    setVariation(0);
    setError(null);
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const serviceNotice =
    status && !status.textAi.ready
      ? {
          tone: "warning" as const,
          title: "AI coding service requires configuration",
          detail: status.textAi.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="coding"
      title="AI Coding Assistant"
      description="Write, debug, refactor, explain, and test production code with copy-ready blocks and edge-case notes."
      serviceTag={status?.textAi.ready ? `Connected (${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"})` : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runCodeTask(0);
        }}
        className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Coding task">
            {TASKS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTask(t)}
                className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  task === t
                    ? "bg-[#4F6EF7] text-white"
                    : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/6">
              <button
                type="button"
                onClick={() => setDetailLevel("detailed")}
                className={`px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  detailLevel === "detailed"
                    ? "bg-white dark:bg-[#1E273B] text-slate-950 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Detailed
              </button>
              <button
                type="button"
                onClick={() => setDetailLevel("concise")}
                className={`px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  detailLevel === "concise"
                    ? "bg-white dark:bg-[#1E273B] text-slate-950 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Concise
              </button>
            </div>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Programming language"
              className="h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#171E2E] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="code-prompt"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Requirements or question
            </label>
            <textarea
              id="code-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the function, API, bug, or refactor goal..."
              className="w-full rounded-xl p-3.5 text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/8 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7] resize-y aivo-scroll"
            />
          </div>

          <div>
            <label
              htmlFor="code-context"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Existing code or error stack trace (optional)
            </label>
            <textarea
              id="code-context"
              rows={4}
              value={codeContext}
              onChange={(e) => setCodeContext(e.target.value)}
              placeholder="Paste existing code, SQL schema, or stack trace here..."
              className="w-full rounded-xl p-3.5 text-xs font-mono bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/8 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7] resize-y aivo-scroll"
            />
          </div>
        </div>

        {error && (
          <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/6">
          <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </Button>
          <Button variant="primary" type="submit" disabled={isLoading || !prompt.trim()}>
            <Code2 className="h-4 w-4" />
            <span>{isLoading ? "Generating..." : "Generate code"}</span>
          </Button>
        </div>
      </form>

      {output || isLoading ? (
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/6">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>{task}</span>
              <span aria-hidden="true"> · </span>
              <span>{language}</span>
              {provider && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize">{provider}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!output || isLoading}
                onClick={() => void runCodeTask(variation + 1)}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span>Regenerate</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!output}
                onClick={() => void handleCopy()}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
          </div>

          {isLoading ? (
            <LoadingSkeleton variant="lines" count={4} />
          ) : (
            <div className="min-w-0 aivo-break-anywhere">
              <MarkdownView content={output} />
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10">
          <EmptyState
            compact
            icon={<Code2 className="h-5 w-5" />}
            title="Ready to write or debug code"
            description="Select a task and language above, describe your requirements, and generate copy-ready code with edge-case notes."
          />
        </div>
      )}
    </ToolWorkspaceShell>
  );
}
