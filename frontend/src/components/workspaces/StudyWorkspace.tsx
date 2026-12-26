import { useState } from "react";
import { Check, Copy, GraduationCap, RefreshCw, RotateCcw } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface StudyWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const STUDY_MODES = [
  "Explain Concept",
  "Study Notes",
  "Flashcards (Q&A)",
  "Practice Quiz",
  "Step-by-Step Solver",
];
const LEVELS = ["School / Beginner", "Undergraduate", "Advanced / Interview"];
const LANGUAGES = ["English", "Kannada", "Hindi"];
const COUNTS = [3, 5, 8, 10];

const SAMPLE_TOPICS = [
  {
    label: "Transformer attention",
    mode: "Explain Concept",
    topic: "How self-attention works in Transformer neural networks, including Query, Key, and Value matrices.",
  },
  {
    label: "SQL joins quiz",
    mode: "Practice Quiz",
    topic: "INNER JOIN, LEFT JOIN, GROUP BY, and window functions in PostgreSQL.",
  },
  {
    label: "Photosynthesis notes",
    mode: "Study Notes",
    topic: "Light-dependent reactions and the Calvin cycle in plant photosynthesis.",
  },
];

export function StudyWorkspace({ onNavigate }: StudyWorkspaceProps) {
  const { status } = useToolsStatus();
  const [mode, setMode] = useState("Explain Concept");
  const [level, setLevel] = useState("Undergraduate");
  const [language, setLanguage] = useState("English");
  const [itemCount, setItemCount] = useState(5);
  const [topic, setTopic] = useState("");

  const [output, setOutput] = useState("");
  const [provider, setProvider] = useState("");
  const [variation, setVariation] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showCountSelector = mode === "Flashcards (Q&A)" || mode === "Practice Quiz";

  const runStudy = async (nextVariation = 0) => {
    const trimmed = topic.trim();
    if (!trimmed || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const res = await aivoApi.runStudyTool({
        topic: trimmed,
        mode,
        level,
        language,
        itemCount,
        variation: nextVariation,
      });
      setOutput(res.result);
      setProvider(res.provider);
      setVariation(nextVariation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate study material.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setMode("Explain Concept");
    setLevel("Undergraduate");
    setLanguage("English");
    setItemCount(5);
    setTopic("");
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
          title: "AI study service requires configuration",
          detail: status.textAi.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="study"
      title="AI Study Assistant"
      description="Turn any topic, chapter, or practice problem into clear explanations, revision notes, flashcards, or quizzes."
      serviceTag={status?.textAi.ready ? `Connected (${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"})` : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runStudy(0);
        }}
        className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Study mode
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Study mode">
              {STUDY_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    mode === m
                      ? "bg-[#4F6EF7] text-white"
                      : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="study-level"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Level
              </label>
              <select
                id="study-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="study-lang"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Language
              </label>
              <select
                id="study-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            {showCountSelector && (
              <div>
                <label
                  htmlFor="study-count"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Items
                </label>
                <select
                  id="study-count"
                  value={itemCount}
                  onChange={(e) => setItemCount(Number(e.target.value))}
                  className="h-10 sm:h-9 px-3 rounded-lg text-xs font-medium tabular-nums bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
                >
                  {COUNTS.map((count) => (
                    <option key={count} value={count}>
                      {count} items
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="study-topic"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
          >
            Topic, syllabus excerpt, or homework question
          </label>
          <textarea
            id="study-topic"
            rows={4}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Enter a concept to learn, paste lecture notes to turn into flashcards, or paste a problem to solve step-by-step..."
            className="w-full rounded-xl p-3.5 text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7] resize-y aivo-scroll"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Examples:</span>
            {SAMPLE_TOPICS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setMode(sample.mode);
                  setTopic(sample.topic);
                }}
                className="min-h-[34px] sm:min-h-0 inline-flex items-center text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
            <Button type="submit" variant="primary" disabled={isLoading || !topic.trim()}>
              <GraduationCap className="h-4 w-4" />
              <span>{isLoading ? "Generating..." : "Generate study guide"}</span>
            </Button>
          </div>
        </div>

        {error && (
          <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
        )}
      </form>

      {output || isLoading ? (
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/6">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>{mode}</span>
              <span aria-hidden="true"> · </span>
              <span>{level}</span>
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
                onClick={() => void runStudy(variation + 1)}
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
            icon={<GraduationCap className="h-5 w-5" />}
            title="Ready to build your study guide"
            description="Choose a study mode above, enter a concept or paste notes, and generate explanations, flashcards, or quizzes."
          />
        </div>
      )}
    </ToolWorkspaceShell>
  );
}
