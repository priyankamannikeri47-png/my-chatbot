import {
  ArrowLeft,
  BookOpen,
  Code2,
  FileSearch,
  FileText,
  Globe,
  GraduationCap,
  ImagePlus,
  Languages,
  PenLine,
} from "lucide-react";
import type { ReactNode } from "react";
import type { WorkspaceView } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";

export interface ToolNavItem {
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  icon: typeof PenLine;
}

export const AI_TOOL_ITEMS: ToolNavItem[] = [
  { id: "writing", label: "AI Writing Assistant", shortLabel: "Writing", icon: PenLine },
  { id: "coding", label: "AI Coding Assistant", shortLabel: "Coding", icon: Code2 },
  { id: "translate", label: "AI Translation Assistant", shortLabel: "Translate", icon: Languages },
  { id: "summarizer", label: "AI Summarizer", shortLabel: "Summarizer", icon: FileText },
  { id: "study", label: "AI Study Assistant", shortLabel: "Study", icon: GraduationCap },
  { id: "image-gen", label: "AI Image Generation", shortLabel: "Images", icon: ImagePlus },
  { id: "search", label: "AI Web Search", shortLabel: "Web Search", icon: Globe },
  { id: "document", label: "AI Document Assistant", shortLabel: "Documents", icon: FileSearch },
];

export interface ServiceNoticeConfig {
  tone: "warning" | "info";
  title: string;
  detail: string;
}

interface ToolWorkspaceShellProps {
  activeToolId: WorkspaceView;
  title: string;
  description: string;
  serviceTag?: string;
  serviceNotice?: ServiceNoticeConfig | null;
  onNavigate?: (view: WorkspaceView) => void;
  headerActions?: ReactNode;
  maxWidthClass?: string;
  children: ReactNode;
}

export function ToolWorkspaceShell({
  activeToolId,
  title,
  description,
  serviceTag,
  serviceNotice,
  onNavigate,
  headerActions,
  maxWidthClass = "max-w-5xl",
  children,
}: ToolWorkspaceShellProps) {
  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 md:py-8">
      <div className={`mx-auto ${maxWidthClass} space-y-6`}>
        {/* Tool Breadcrumb & Switcher Strip */}
        {onNavigate && (
          <div className="flex flex-col gap-3 pb-4 border-b border-slate-200/80 dark:border-white/8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onNavigate("tools")}
                className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#3B5BDB] dark:hover:text-[#8BA4FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Explore AI Tools</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("architecture")}
                className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-0 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Service architecture</span>
              </button>
            </div>

            <nav
              aria-label="AI Tools Switcher"
              className="flex items-center gap-1.5 overflow-x-auto aivo-scroll pb-0.5"
            >
              {AI_TOOL_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeToolId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? "bg-[#4F6EF7] text-white"
                        : "bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Tool Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
                {title}
              </h1>
              {serviceTag && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · {serviceTag}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              {description}
            </p>
          </div>
          {headerActions && <div className="shrink-0">{headerActions}</div>}
        </div>

        {/* External Service / Configuration Notice */}
        {serviceNotice && (
          <AlertBanner
            tone={serviceNotice.tone}
            title={serviceNotice.title}
            message={serviceNotice.detail}
          />
        )}

        {children}
      </div>
    </div>
  );
}
