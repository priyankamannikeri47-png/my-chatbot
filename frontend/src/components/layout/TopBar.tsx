import { useState } from "react";
import { Check, Home, Menu, Moon, Pencil, Plus, Sun, X } from "lucide-react";
import type { ThemeMode } from "../../hooks/useTheme.ts";
import type { WorkspaceView } from "../../types/index.ts";
import { Button } from "../common/Button.tsx";

interface TopBarProps {
  activeView: WorkspaceView;
  conversationId?: string | null;
  conversationTitle?: string;
  onRenameConversation?: (id: string, title: string) => Promise<void>;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMobileSidebar: () => void;
  onGoHome: () => void;
  onNewChat: () => void;
}

const VIEW_TITLES: Record<WorkspaceView, string> = {
  home: "AIVO AI Home",
  tools: "Explore AI Tools",
  chat: "AI Chat",
  history: "Chat History",
  voice: "AI Voice Assistant",
  writing: "AI Writing Assistant",
  coding: "AI Coding Assistant",
  translate: "AI Translation Assistant",
  summarizer: "AI Summarizer",
  study: "AI Study Assistant",
  document: "AI Document Assistant",
  vision: "Image Understanding",
  "image-gen": "AI Image Generation",
  search: "AI Web Search",
  knowledge: "Document Library",
  architecture: "Architecture",
  settings: "Settings",
  profile: "User Profile",
  help: "Help and Support",
};

export function TopBar({
  activeView,
  conversationId,
  conversationTitle,
  onRenameConversation,
  theme,
  onToggleTheme,
  onOpenMobileSidebar,
  onGoHome,
  onNewChat,
}: TopBarProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");

  const title =
    activeView === "chat" && conversationTitle
      ? conversationTitle
      : VIEW_TITLES[activeView];

  const canRename =
    activeView === "chat" &&
    Boolean(conversationId) &&
    !conversationId?.startsWith("temp_") &&
    Boolean(onRenameConversation);

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversationId || !onRenameConversation || !draftTitle.trim()) return;
    await onRenameConversation(conversationId, draftTitle.trim());
    setEditing(false);
  };

  return (
    <header className="h-14 shrink-0 px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2.5 sm:gap-4 border-b border-slate-200/80 dark:border-white/6 bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/8 shrink-0 cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        {activeView !== "home" && (
          <button
            type="button"
            onClick={onGoHome}
            title="Back to Home Dashboard"
            aria-label="Back to Home Dashboard"
            className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/8 shrink-0 transition-colors cursor-pointer"
          >
            <Home className="h-4 w-4" />
          </button>
        )}

        {editing && canRename ? (
          <form onSubmit={handleSaveRename} className="flex items-center gap-1.5 min-w-0 flex-1 max-w-sm">
            <input
              type="text"
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              maxLength={120}
              className="h-9 px-2.5 rounded-xl text-sm bg-white dark:bg-[#121722] border border-[#4F6EF7] text-slate-900 dark:text-white focus:outline-none flex-1 min-w-0"
            />
            <button
              type="submit"
              aria-label="Save conversation title"
              className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-xl bg-[#4F6EF7] text-white cursor-pointer shrink-0"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Cancel rename"
              className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="font-display text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {canRename && (
              <button
                type="button"
                onClick={() => {
                  setDraftTitle(conversationTitle || "");
                  setEditing(true);
                }}
                aria-label="Rename conversation"
                title="Rename conversation"
                className="h-9 w-9 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-xl sm:rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <Button variant="secondary" size="sm" onClick={onNewChat} className="whitespace-nowrap shrink-0">
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New chat</span>
        </Button>
      </div>
    </header>
  );
}
