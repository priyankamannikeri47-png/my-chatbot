import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  FileSearch,
  FileText,
  Globe,
  GraduationCap,
  ImagePlus,
  Languages,
  Layers,
  PenLine,
  Search,
} from "lucide-react";
import type { WorkspaceView } from "../../types/index.ts";
import { useToolsStatus } from "../../hooks/useToolsStatus.ts";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";

interface ExploreToolsHubProps {
  onOpenTool: (view: WorkspaceView) => void;
}

type ToolCategory = "all" | "writing-docs" | "code-learning" | "search-visuals";

interface ExploreToolCard {
  id: WorkspaceView;
  number: string;
  title: string;
  category: Exclude<ToolCategory, "all">;
  categoryLabel: string;
  description: string;
  capabilities: string;
  endpoint: string;
  serviceKind: "textAi" | "webSearch" | "imageGeneration" | "documentParser";
  icon: typeof PenLine;
  gradient: string;
  hoverBorder: string;
}

const TOOL_CARDS: ExploreToolCard[] = [
  {
    id: "writing",
    number: "01",
    title: "AI Writing Assistant",
    category: "writing-docs",
    categoryLabel: "Writing & Docs",
    description:
      "Draft emails, articles, essays, product copy, and reports with tailored tone, audience, and length controls.",
    capabilities: "Formats · Tone control · Word count · Regenerate variations",
    endpoint: "/api/tools/write",
    serviceKind: "textAi",
    icon: PenLine,
    gradient: "from-[#4F6EF7] to-[#3B5BDB]",
    hoverBorder: "hover:border-[#4F6EF7]/45",
  },
  {
    id: "coding",
    number: "02",
    title: "AI Coding Assistant",
    category: "code-learning",
    categoryLabel: "Code & Learning",
    description:
      "Generate, debug, refactor, explain, and unit-test code across TypeScript, Python, Go, SQL, Rust, and more.",
    capabilities: "5 dev tasks · Stack selector · Context input · Copyable code blocks",
    endpoint: "/api/tools/code",
    serviceKind: "textAi",
    icon: Code2,
    gradient: "from-[#3B82F6] to-[#1D4ED8]",
    hoverBorder: "hover:border-blue-500/45",
  },
  {
    id: "translate",
    number: "03",
    title: "AI Translation Assistant",
    category: "writing-docs",
    categoryLabel: "Writing & Docs",
    description:
      "Translate fluently across English, Kannada, Hindi, and 12+ global languages with tone tuning and voice playback.",
    capabilities: "Auto-detect · Swap panes · Kannada & Hindi · Speech output",
    endpoint: "/api/tools/translate",
    serviceKind: "textAi",
    icon: Languages,
    gradient: "from-[#4F46E5] to-[#0EA5E9]",
    hoverBorder: "hover:border-indigo-500/45",
  },
  {
    id: "summarizer",
    number: "04",
    title: "AI Summarizer",
    category: "writing-docs",
    categoryLabel: "Writing & Docs",
    description:
      "Distill long articles, transcripts, or memos into bullet points, executive summaries, TL;DRs, or action items.",
    capabilities: "4 summary formats · Focus topic · Compression stats",
    endpoint: "/api/tools/summarize",
    serviceKind: "textAi",
    icon: FileText,
    gradient: "from-[#0EA5E9] to-[#2563EB]",
    hoverBorder: "hover:border-sky-500/45",
  },
  {
    id: "study",
    number: "05",
    title: "AI Study Assistant",
    category: "code-learning",
    categoryLabel: "Code & Learning",
    description:
      "Master complex subjects with concept explanations, revision notes, flashcards, practice quizzes, and step-by-step solvers.",
    capabilities: "5 study modes · Difficulty levels · Practice quizzes & keys",
    endpoint: "/api/tools/study",
    serviceKind: "textAi",
    icon: GraduationCap,
    gradient: "from-[#6366F1] to-[#4338CA]",
    hoverBorder: "hover:border-indigo-500/45",
  },
  {
    id: "image-gen",
    number: "06",
    title: "AI Image Generation",
    category: "search-visuals",
    categoryLabel: "Search & Visuals",
    description:
      "Render custom visuals from descriptive prompts with aspect ratio, artistic style, and lighting presets.",
    capabilities: "5 aspect ratios · Style & lighting · PNG download · Gallery",
    endpoint: "/api/tools/generate-image",
    serviceKind: "imageGeneration",
    icon: ImagePlus,
    gradient: "from-[#8B5CF6] to-[#6366F1]",
    hoverBorder: "hover:border-violet-500/45",
  },
  {
    id: "search",
    number: "07",
    title: "AI Web Search",
    category: "search-visuals",
    categoryLabel: "Search & Visuals",
    description:
      "Synthesize up-to-date answers from live web results complete with clickable source links and briefing modes.",
    capabilities: "Live Google Search grounding · Briefing modes · Citations",
    endpoint: "/api/tools/search",
    serviceKind: "webSearch",
    icon: Globe,
    gradient: "from-[#06B6D4] to-[#0284C7]",
    hoverBorder: "hover:border-cyan-500/45",
  },
  {
    id: "document",
    number: "08",
    title: "AI Document Assistant",
    category: "writing-docs",
    categoryLabel: "Writing & Docs",
    description:
      "Upload PDF, DOCX, or TXT files for secure text extraction, executive summaries, and interactive document Q&A.",
    capabilities: "Drag & drop upload · PDF / DOCX / TXT · Interactive Q&A",
    endpoint: "/api/tools/document/upload",
    serviceKind: "documentParser",
    icon: FileSearch,
    gradient: "from-[#14B8A6] to-[#0D9488]",
    hoverBorder: "hover:border-teal-500/45",
  },
];

const CATEGORY_TABS: Array<{ id: ToolCategory; label: string }> = [
  { id: "all", label: "All Tools (8)" },
  { id: "writing-docs", label: "Writing & Docs" },
  { id: "code-learning", label: "Code & Learning" },
  { id: "search-visuals", label: "Search & Visuals" },
];

export function ExploreToolsHub({ onOpenTool }: ExploreToolsHubProps) {
  const [category, setCategory] = useState<ToolCategory>("all");
  const [query, setQuery] = useState("");
  const { status, loading } = useToolsStatus();

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOL_CARDS.filter((tool) => {
      if (category !== "all" && tool.category !== category) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.capabilities.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const getServiceState = (kind: ExploreToolCard["serviceKind"]) => {
    if (!status) {
      return { ready: true, label: loading ? "Checking service..." : "Backend connected" };
    }
    if (kind === "textAi") {
      return status.textAi.ready
        ? {
            ready: true,
            label: `Ready via ${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"}`,
          }
        : { ready: false, label: "Needs AI API key in Secrets" };
    }
    if (kind === "documentParser") {
      return status.documentParser.ready
        ? { ready: true, label: "PDF, DOCX, TXT ready" }
        : { ready: false, label: "Parser ready · AI needs key" };
    }
    if (kind === "webSearch") {
      return status.webSearch.ready
        ? { ready: true, label: "Google Search ready" }
        : { ready: false, label: "Needs GEMINI_API_KEY" };
    }
    return status.imageGeneration.ready
      ? { ready: true, label: "Requires billing-enabled Gemini key" }
      : { ready: false, label: "Needs billing-enabled GEMINI_API_KEY" };
  };

  const hasMissingCoreKey =
    status && (!status.textAi.ready || !status.webSearch.ready);

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-7">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Explore AI Tools
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Launch focused, single-purpose AI workspaces connected directly to AIVO AI backend services.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenTool("architecture")}
            className="inline-flex items-center gap-1.5 self-start lg:self-auto px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-[#4F6EF7]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-[#4F6EF7]" />
            <span>Inspect backend adapters</span>
          </button>
        </div>

        {/* Live Service Readiness Summary */}
        {status && (
          <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Backend Service Readiness
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Active text engine: {status.textAi.activeProvider === "openai" ? `OpenAI (${status.textAi.model})` : status.textAi.activeProvider === "gemini" ? `Gemini (${status.textAi.model})` : "Unconfigured"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-[#0D111A] p-3 border border-slate-200/80 dark:border-white/6">
                {status.textAi.ready ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Text & Code AI
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {status.textAi.ready
                      ? `Connected (${status.textAi.activeProvider === "openai" ? "OpenAI" : "Gemini"})`
                      : "Configure OPENAI_API_KEY or GEMINI_API_KEY"}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-[#0D111A] p-3 border border-slate-200/80 dark:border-white/6">
                {status.webSearch.ready ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Web Search Grounding
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {status.webSearch.ready
                      ? "Google Search enabled"
                      : "Requires GEMINI_API_KEY in Secrets"}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-[#0D111A] p-3 border border-slate-200/80 dark:border-white/6">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Image Studio
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Requires billing-enabled GEMINI_API_KEY
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-[#0D111A] p-3 border border-slate-200/80 dark:border-white/6">
                {status.documentParser.ready ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Document Parser
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    PDF, DOCX, TXT (up to {status.documentParser.maxFileSizeMb} MB)
                  </div>
                </div>
              </div>
            </div>

            {hasMissingCoreKey && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                One or more external AI providers require an API key in Settings &gt; Secrets before generating outputs.
              </p>
            )}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/6 max-w-full min-w-0 overflow-x-auto aivo-scroll self-start"
            role="tablist"
            aria-label="Filter AI tools by category"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-white dark:bg-[#1B2234] text-slate-950 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tools by name or feature..."
              aria-label="Filter AI tools"
              className="w-full h-10 sm:h-9 pl-8 pr-3 rounded-xl text-xs bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
            />
          </div>
        </div>

        {/* 8 Specialized Tools Grid */}
        {filteredTools.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10">
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title={`No tools matched "${query}"`}
              description="Reset your search or switch category tabs to view all eight specialized AI workspaces."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredTools.map((tool) => {
              const Icon = tool.icon;
              const svc = getServiceState(tool.serviceKind);
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool.id)}
                  className={`aivo-feature-card group text-left rounded-2xl p-5 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-5 cursor-pointer ${tool.hoverBorder}`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`h-11 w-11 rounded-xl bg-gradient-to-br ${tool.gradient} text-white flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                        {tool.number}
                      </span>
                    </div>

                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {tool.categoryLabel}
                      </div>
                      <h3 className="mt-0.5 font-display text-[16px] font-semibold text-slate-900 dark:text-white tracking-[-0.01em]">
                        {tool.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-white/6">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tool.capabilities}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] truncate ${
                          svc.ready
                            ? "text-slate-500 dark:text-slate-400"
                            : "text-amber-700 dark:text-amber-300 font-medium"
                        }`}
                      >
                        {svc.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#8BA4FF] whitespace-nowrap shrink-0">
                        <span>Open tool</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
