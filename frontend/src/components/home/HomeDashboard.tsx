import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  Code2,
  Eye,
  FileSearch,
  Globe,
  ImagePlus,
  Languages,
  MessageSquare,
  Mic,
  Paperclip,
} from "lucide-react";
import { AivoLogo } from "../brand/AivoLogo.tsx";
import type { ReasoningMode, WorkspaceView } from "../../types/index.ts";

interface HomeDashboardProps {
  mode: ReasoningMode;
  onModeChange: (mode: ReasoningMode) => void;
  onStartChat: (prompt: string) => void;
  onOpenWorkspace: (view: WorkspaceView) => void;
}

interface FeatureCardConfig {
  id: WorkspaceView;
  title: string;
  description: string;
  cta: string;
  icon: typeof MessageSquare;
  iconGradient: string;
  hoverGlow: string;
}

const FEATURE_CARDS: FeatureCardConfig[] = [
  {
    id: "chat",
    title: "AI Chat",
    description: "Stream thoughtful multi-turn conversations grounded in your workspace context.",
    cta: "Start chatting",
    icon: MessageSquare,
    iconGradient: "from-[#4F6EF7] to-[#3B5BDB]",
    hoverGlow: "hover:border-[#4F6EF7]/45 hover:shadow-[0_12px_32px_-12px_rgba(79,110,247,0.28)]",
  },
  {
    id: "voice",
    title: "AI Voice Assistant",
    description: "Speak naturally with real-time voice input and spoken conversational responses.",
    cta: "Open voice",
    icon: AudioLines,
    iconGradient: "from-[#0EA5E9] to-[#2563EB]",
    hoverGlow: "hover:border-sky-500/45 hover:shadow-[0_12px_32px_-12px_rgba(14,165,233,0.25)]",
  },
  {
    id: "document",
    title: "Document Analysis",
    description: "Upload notes, CSV, Markdown, or paste reports for clear summaries and takeaways.",
    cta: "Analyze document",
    icon: FileSearch,
    iconGradient: "from-[#14B8A6] to-[#0D9488]",
    hoverGlow: "hover:border-teal-500/45 hover:shadow-[0_12px_32px_-12px_rgba(20,184,166,0.24)]",
  },
  {
    id: "vision",
    title: "Image Understanding",
    description: "Drop screenshots, charts, or photos to extract text, structure, and visual insights.",
    cta: "Inspect image",
    icon: Eye,
    iconGradient: "from-[#6366F1] to-[#4338CA]",
    hoverGlow: "hover:border-indigo-500/45 hover:shadow-[0_12px_32px_-12px_rgba(99,102,241,0.26)]",
  },
  {
    id: "image-gen",
    title: "AI Image Generation",
    description: "Turn text concepts into crisp studio visuals with aspect ratio and style presets.",
    cta: "Open studio",
    icon: ImagePlus,
    iconGradient: "from-[#8B5CF6] to-[#6366F1]",
    hoverGlow: "hover:border-violet-500/45 hover:shadow-[0_12px_32px_-12px_rgba(139,92,246,0.26)]",
  },
  {
    id: "coding",
    title: "Coding Assistant",
    description: "Write, debug, refactor, and explain production code across modern stacks.",
    cta: "Write code",
    icon: Code2,
    iconGradient: "from-[#3B82F6] to-[#1D4ED8]",
    hoverGlow: "hover:border-blue-500/45 hover:shadow-[0_12px_32px_-12px_rgba(59,130,246,0.26)]",
  },
  {
    id: "search",
    title: "Web Search",
    description: "Explore live web answers synthesized with clickable source citations.",
    cta: "Search web",
    icon: Globe,
    iconGradient: "from-[#06B6D4] to-[#0284C7]",
    hoverGlow: "hover:border-cyan-500/45 hover:shadow-[0_12px_32px_-12px_rgba(6,182,212,0.24)]",
  },
  {
    id: "translate",
    title: "Translation Assistant",
    description: "Translate prose fluently across languages with tone control and instant swap.",
    cta: "Translate text",
    icon: Languages,
    iconGradient: "from-[#4F46E5] to-[#0EA5E9]",
    hoverGlow: "hover:border-indigo-400/45 hover:shadow-[0_12px_32px_-12px_rgba(79,70,229,0.25)]",
  },
];

const QUICK_IDEAS = [
  "Compare SSE vs WebSockets for AI chat",
  "Summarize a quarterly product roadmap",
  "Write a clean TypeScript API client",
  "Translate a launch email into Japanese",
];

const MODE_OPTIONS: Array<{ id: ReasoningMode; label: string }> = [
  { id: "fast", label: "Fast" },
  { id: "balanced", label: "Balanced" },
  { id: "deep", label: "Deep" },
];

const HERO_BACKDROP = "/src/assets/images/aivo_hero_prism_1798264711501.jpg";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function HomeDashboard({
  mode,
  onModeChange,
  onStartChat,
  onOpenWorkspace,
}: HomeDashboardProps) {
  const [prompt, setPrompt] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [prompt]);

  const submitPrompt = () => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    onStartChat(trimmed);
    setPrompt("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitPrompt();
    }
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll aivo-hero-mesh px-0">
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 pt-6 pb-14 md:pt-12 md:pb-20">
        {/* Hero Section */}
        <section className="relative flex flex-col items-center text-center mb-10 md:mb-14">
          {/* Subtle architectural backdrop card */}
          <div className="w-full max-w-4xl relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/10 px-4 sm:px-8 md:px-10 pt-8 pb-8 sm:pt-10 sm:pb-10 md:pt-12 md:pb-12 bg-white/75 dark:bg-[#0F141F]/80 backdrop-blur-md">
            {!imageFailed && (
              <img
                src={HERO_BACKDROP}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-[0.12] dark:opacity-[0.28]"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/70 via-white/85 to-white dark:from-[#0B0E14]/55 dark:via-[#0B0E14]/75 dark:to-[#0F141F]"
            />

            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-4 sm:mb-5">
                <AivoLogo size={42} wordmarkSize="lg" />
              </div>

              <h1 className="font-display text-2xl sm:text-4xl md:text-[2.75rem] font-semibold tracking-tight leading-[1.15] text-slate-950 dark:text-white text-balance max-w-2xl">
                {getGreeting()}. Welcome to{" "}
                <span className="bg-gradient-to-r from-[#3B5BDB] via-[#4F6EF7] to-[#0EA5E9] dark:from-[#8BA4FF] dark:via-[#6D8BFF] dark:to-[#38BDF8] bg-clip-text text-transparent">
                  AIVO AI
                </span>
              </h1>

              <p className="mt-2.5 sm:mt-3 font-display text-sm sm:text-lg font-medium text-slate-700 dark:text-slate-200 tracking-[-0.01em]">
                Think Smarter. Explore Further.
              </p>

              {/* Central Prompt Box — Dominant Focal Anchor */}
              <div className="mt-6 sm:mt-8 w-full max-w-2xl text-left">
                <div className="group rounded-2xl bg-white dark:bg-[#131926] border border-slate-200 dark:border-white/12 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_48px_-18px_rgba(0,0,0,0.65)] focus-within:border-[#4F6EF7]/70 focus-within:ring-4 focus-within:ring-[#4F6EF7]/12 transition-all">
                  <textarea
                    ref={textareaRef}
                    rows={2}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask anything, explore everything..."
                    aria-label="Central AIVO AI prompt"
                    className="w-full resize-none bg-transparent px-4 sm:px-5 pt-4 pb-2 text-[15px] sm:text-[15.5px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-40 aivo-scroll"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-3.5 pb-3 pt-1">
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <div
                        className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/6"
                        role="group"
                        aria-label="Reasoning mode"
                      >
                        {MODE_OPTIONS.map((option) => {
                          const active = mode === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => onModeChange(option.id)}
                              className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                active
                                  ? "bg-white dark:bg-[#1E273B] text-slate-950 dark:text-white shadow-xs"
                                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenWorkspace("document")}
                        title="Analyze a document"
                        aria-label="Open Document Analysis"
                        className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
                      >
                        <Paperclip className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenWorkspace("voice")}
                        title="Use Voice Assistant"
                        aria-label="Open AI Voice Assistant"
                        className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={submitPrompt}
                      disabled={!prompt.trim()}
                      aria-label="Send prompt"
                      className="inline-flex items-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-gradient-to-r from-[#4F6EF7] to-[#3B5BDB] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Explore</span>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Subtle unboxed quick suggestion links */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  {QUICK_IDEAS.map((idea, idx) => (
                    <span key={idea} className="inline-flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onStartChat(idea)}
                        className="min-h-[36px] sm:min-h-0 inline-flex items-center py-1 sm:py-0 hover:text-[#3B5BDB] dark:hover:text-[#8BA4FF] underline-offset-4 hover:underline transition-colors cursor-pointer text-center"
                      >
                        {idea}
                      </button>
                      {idx < QUICK_IDEAS.length - 1 && (
                        <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AI Feature Cards Dashboard */}
        <section aria-labelledby="aivo-tools-heading">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-6">
            <div>
              <h2
                id="aivo-tools-heading"
                className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"
              >
                AI Workspaces
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose a specialized studio to jump straight into focused work.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkspace("tools")}
              className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 text-xs font-semibold text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>Explore AI Tools</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onOpenWorkspace(card.id)}
                  className={`aivo-feature-card group text-left rounded-2xl p-5 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 flex flex-col justify-between gap-5 cursor-pointer ${card.hoverGlow}`}
                >
                  <div className="space-y-4">
                    <div
                      className={`h-11 w-11 rounded-xl bg-gradient-to-br ${card.iconGradient} text-white flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div>
                      <h3 className="font-display text-[16px] font-semibold text-slate-900 dark:text-white tracking-[-0.01em]">
                        {card.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                        {card.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#3B5BDB] dark:text-[#7A95FF]">
                    <span>{card.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
