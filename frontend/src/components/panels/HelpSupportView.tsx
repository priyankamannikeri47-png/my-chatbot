import { useState } from "react";
import { ChevronDown, Check, Layers, Send } from "lucide-react";
import type { WorkspaceView } from "../../types/index.ts";
import { Button } from "../common/Button.tsx";

interface HelpSupportViewProps {
  onOpenView: (view: WorkspaceView) => void;
}

const FAQS = [
  {
    q: "How do I ground AI Chat answers with my own notes?",
    a: "Open Document Library from the sidebar, add your notes or guidelines, then keep the Context toggle active inside the AI Chat composer. Matching snippets are retrieved automatically and cited beneath responses.",
  },
  {
    q: "How do I collapse the sidebar on desktop?",
    a: "Use the collapse button at the top right of the sidebar to switch cleanly between the full navigation panel and a compact icon rail. Hover any icon to see its label.",
  },
  {
    q: "What is the difference between Fast, Balanced, and Deep modes?",
    a: "Fast responds concisely with lower latency, Balanced pairs readability with depth, and Deep takes extra reasoning care for complex coding, architecture, or comparison questions.",
  },
  {
    q: "How can developers connect MongoDB, Pinecone, or OpenAI later?",
    a: "AIVO AI isolates each service behind TypeScript adapter interfaces in backend/adapters/. Visit Architecture from the sidebar to inspect active adapters, planned environment variables, and Express API endpoints.",
  },
  {
    q: "Why does AI Image Generation ask for a billing-enabled key?",
    a: "Image creation uses a specialized Gemini image model requiring a paid-tier key. All other workspaces—including AI Chat, Voice Assistant, Document Analysis, Image Understanding, Coding, Web Search, and Translation—work right out of the box.",
  },
];

const SHORTCUTS = [
  { keys: "Enter", action: "Send prompt or message" },
  { keys: "Shift + Enter", action: "Insert a new line" },
  { keys: "Esc", action: "Close modal dialogs or mobile drawer" },
];

export function HelpSupportView({ onOpenView }: HelpSupportViewProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitted(true);
    setSubject("");
    setMessage("");
    window.setTimeout(() => setSubmitted(false), 3500);
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
              Help & Support
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Quick answers, keyboard shortcuts, and developer guides for AIVO AI.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onOpenView("architecture")}>
            <Layers className="h-4 w-4" />
            <span>View architecture</span>
          </Button>
        </div>

        {/* Interactive FAQ Accordion */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 divide-y divide-slate-200 dark:divide-white/6 overflow-hidden">
          {FAQS.map((item, idx) => {
            const expanded = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(expanded ? null : idx)}
                  aria-expanded={expanded}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/3 transition-colors cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Keyboard Shortcuts */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Keyboard shortcuts
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-white/6">
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-600 dark:text-slate-300">{s.action}</span>
                <kbd className="font-mono text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-white/8 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>

        {/* Support / Feedback Note Form */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Send feedback or a support note
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Share feature requests or questions about your workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
            />
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how we can help..."
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7] resize-none"
            />
            <div className="flex items-center justify-between gap-3">
              {submitted ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  Note recorded. Thank you for your feedback.
                </span>
              ) : (
                <span />
              )}
              <Button variant="primary" size="sm" type="submit">
                <Send className="h-3.5 w-3.5" />
                <span>Submit note</span>
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
