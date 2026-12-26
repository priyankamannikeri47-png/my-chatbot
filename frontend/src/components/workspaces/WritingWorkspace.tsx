import { useState } from "react";
import { Check, Copy, PenLine, RefreshCw, RotateCcw } from "lucide-react";
import { aivoApi } from "../../services/api.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { MarkdownView } from "../chat/MarkdownView.tsx";
import { ToolWorkspaceShell } from "./ToolWorkspaceShell.tsx";

interface WritingWorkspaceProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const FORMATS = [
  "Email",
  "Blog Post",
  "Article",
  "Product Copy",
  "Social Post",
  "Report",
  "Cover Letter",
  "Essay",
];
const TONES = ["Professional", "Persuasive", "Friendly", "Academic", "Concise", "Storytelling"];
const LENGTHS = ["Short", "Medium", "Long"];
const LANGUAGES = ["English", "Kannada", "Hindi"];

const QUICK_PROMPTS = [
  {
    label: "Product launch email",
    format: "Email",
    tone: "Persuasive",
    topic: "Announce AIVO AI 2.0 release to existing users highlighting faster voice mode, document analysis, and multilingual support.",
  },
  {
    label: "Technical blog outline",
    format: "Blog Post",
    tone: "Professional",
    topic: "Why clean adapter patterns make AI web platforms easier to scale from prototype to production.",
  },
];

export function WritingWorkspace({ onNavigate }: WritingWorkspaceProps) {
  const { status } = useToolsStatus();
  const [format, setFormat] = useState("Email");
  const [tone, setTone] = useState("Professional");
  const [length, setLength] = useState("Medium");
  const [language, setLanguage] = useState("English");
  const [audience, setAudience] = useState("");
  const [topic, setTopic] = useState("");

  const [output, setOutput] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [provider, setProvider] = useState("");
  const [variation, setVariation] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateDraft = async (nextVariation = 0) => {
    const trimmed = topic.trim();
    if (!trimmed || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const res = await aivoApi.runWritingTool({
        topic: trimmed,
        format,
        tone,
        length,
        audience: audience.trim() || undefined,
        language,
        variation: nextVariation,
      });
      setOutput(res.result);
      setWordCount(res.wordCount);
      setProvider(res.provider);
      setVariation(nextVariation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate writing draft.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setFormat("Email");
    setTone("Professional");
    setLength("Medium");
    setLanguage("English");
    setAudience("");
    setTopic("");
    setOutput("");
    setWordCount(0);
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
          title: "AI text service requires configuration",
          detail: status.textAi.note,
        }
      : null;

  return (
    <ToolWorkspaceShell
      activeToolId="writing"
      title="AI Writing Assistant"
      description="Craft emails, articles, essays, product copy, and reports with tailored tone, audience, and length."
      serviceTag={status?.textAi.ready ? `Connected (${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"})` : undefined}
      serviceNotice={serviceNotice}
      onNavigate={onNavigate}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Structured Inputs */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generateDraft(0);
          }}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="write-format"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Format
              </label>
              <select
                id="write-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              >
                {FORMATS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="write-lang"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Output language
              </label>
              <select
                id="write-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Tone
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Writing tone">
              {TONES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTone(item)}
                  className={`px-2.5 min-h-[36px] sm:min-h-0 sm:py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    tone === item
                      ? "bg-[#4F6EF7] text-white"
                      : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Target length
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Target length">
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
              htmlFor="write-audience"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Target audience (optional)
            </label>
            <input
              id="write-audience"
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g., Engineering leaders, prospective customers..."
              className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="write-topic"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Topic, brief, or key points
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {topic.length} chars
              </span>
            </div>
            <textarea
              id="write-topic"
              rows={6}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Describe what you want to write, key messages to include, and any call to action..."
              className="w-full rounded-xl p-3 text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7] resize-y aivo-scroll"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Samples:</span>
            {QUICK_PROMPTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setFormat(sample.format);
                  setTone(sample.tone);
                  setTopic(sample.topic);
                }}
                className="min-h-[32px] sm:min-h-0 inline-flex items-center text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {error && (
            <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/6">
            <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
            <Button type="submit" variant="primary" disabled={isLoading || !topic.trim()}>
              <PenLine className="h-4 w-4" />
              <span>{isLoading ? "Generating..." : "Generate draft"}</span>
            </Button>
          </div>
        </form>

        {/* Right: Output Panel */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 md:p-6 min-h-[420px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-white/6">
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {output ? (
                <>
                  <span>{format}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{tone}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{wordCount} words</span>
                  {provider && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{provider}</span>
                    </>
                  )}
                </>
              ) : (
                <span>Draft preview</span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!output || isLoading}
                onClick={() => void generateDraft(variation + 1)}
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

          <div className="flex-1 min-w-0 aivo-break-anywhere">
            {isLoading ? (
              <LoadingSkeleton variant="lines" count={4} />
            ) : output ? (
              <MarkdownView content={output} />
            ) : (
              <div className="h-full min-h-[280px] flex items-center justify-center">
                <EmptyState
                  compact
                  icon={<PenLine className="h-5 w-5" />}
                  title="Your draft will appear here"
                  description="Enter your brief on the left and click Generate draft to create polished copy."
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </ToolWorkspaceShell>
  );
}
