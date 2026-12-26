import { useMemo, useState } from "react";
import { Calendar, MessageSquare, Pencil, Pin, Plus, Search, Trash2 } from "lucide-react";
import type { ConversationSummary } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { EmptyState } from "../common/EmptyState.tsx";
import { LoadingSkeleton } from "../common/LoadingSkeleton.tsx";
import { Modal } from "../common/Modal.tsx";

interface ChatHistoryViewProps {
  summaries: ConversationSummary[];
  isLoading?: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  autoSaveEnabled: boolean;
  onOpenSettings: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onTogglePinConversation: (id: string, nextPinned: boolean) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
}

type HistoryFilter = "all" | "pinned" | "fast" | "balanced" | "deep";

function getDateBucket(item: ConversationSummary): string {
  if (item.pinned) return "Pinned";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOf7Days = startOfToday - 86_400_000 * 6;
  const startOf30Days = startOfToday - 86_400_000 * 29;
  const ts = new Date(item.updatedAt).getTime();

  if (ts >= startOfToday) return "Today";
  if (ts >= startOfYesterday) return "Yesterday";
  if (ts >= startOf7Days) return "Previous 7 days";
  if (ts >= startOf30Days) return "Previous 30 days";
  return new Date(ts).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function formatConversationTimestamp(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export function ChatHistoryView({
  summaries,
  isLoading = false,
  searchQuery,
  onSearchChange,
  autoSaveEnabled,
  onOpenSettings,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
}: ChatHistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [renaming, setRenaming] = useState<ConversationSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<ConversationSummary | null>(null);

  const filtered = useMemo(() => {
    return summaries.filter((item) => {
      if (filter === "pinned" && !item.pinned) return false;
      if ((filter === "fast" || filter === "balanced" || filter === "deep") && item.mode !== filter) {
        return false;
      }
      return true;
    });
  }, [summaries, filter]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ label: string; items: ConversationSummary[] }> = [];
    const indexByLabel = new Map<string, number>();

    for (const item of filtered) {
      const label = getDateBucket(item);
      const existingIdx = indexByLabel.get(label);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(item);
      } else {
        indexByLabel.set(label, groups.length);
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [filtered]);

  const filters: Array<{ id: HistoryFilter; label: string }> = [
    { id: "all", label: "All" },
    { id: "pinned", label: "Pinned" },
    { id: "fast", label: "Fast" },
    { id: "balanced", label: "Balanced" },
    { id: "deep", label: "Deep" },
  ];

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
              Chat History
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Private to your signed-in account, organized by date with full message search.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={onNewChat} className="whitespace-nowrap shrink-0">
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </Button>
        </div>

        {!autoSaveEnabled && (
          <AlertBanner
            tone="warning"
            title="Auto-save is paused in Privacy Settings"
            message="New conversations run in private temporary mode and will not be added here until re-enabled."
            action={
              <Button variant="secondary" size="sm" onClick={onOpenSettings}>
                Manage Privacy
              </Button>
            }
          />
        )}

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search previous conversations by title or message content..."
              aria-label="Search chat history"
              className="w-full h-10 pl-10 pr-4 rounded-xl text-sm bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/6 max-w-full overflow-x-auto aivo-scroll"
            role="group"
            aria-label="Filter conversations"
          >
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filter === item.id
                    ? "bg-white dark:bg-[#1B2336] text-slate-950 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <LoadingSkeleton variant="list" count={4} />
        ) : groupedByDate.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8">
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title={
                summaries.length === 0 && !searchQuery
                  ? "No saved conversations yet"
                  : "No matching conversations"
              }
              description={
                summaries.length === 0 && !searchQuery
                  ? "Start a conversation and AIVO AI will save and organize it here by date."
                  : "Try clearing your search query or switching the active filter."
              }
              action={
                <Button variant="primary" size="sm" onClick={onNewChat}>
                  Start a conversation
                </Button>
              }
            />
          </div>
        ) : (
          <div className="space-y-6">
            {groupedByDate.map((group) => (
              <section key={group.label} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {group.label === "Pinned" ? (
                      <Pin className="h-3.5 w-3.5 text-[#4F6EF7]" />
                    ) : (
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    <span>{group.label}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {group.items.length} {group.items.length === 1 ? "chat" : "chats"}
                  </span>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 divide-y divide-slate-200 dark:divide-white/6 overflow-hidden">
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/3 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectConversation(item.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {item.pinned && <Pin className="h-3.5 w-3.5 text-[#4F6EF7] shrink-0" />}
                          <span className="font-display text-[15px] font-semibold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </span>
                        </div>
                        {item.lastMessagePreview && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.lastMessagePreview}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="capitalize">{item.mode}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {item.messageCount} {item.messageCount === 1 ? "message" : "messages"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatConversationTimestamp(item.updatedAt)}</span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onTogglePinConversation(item.id, !item.pinned)}
                          aria-label={item.pinned ? "Unpin conversation" : "Pin conversation"}
                          title={item.pinned ? "Unpin" : "Pin"}
                          className={`h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            item.pinned
                              ? "text-[#4F6EF7] bg-[#4F6EF7]/12"
                              : "text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10"
                          }`}
                        >
                          <Pin className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenaming(item);
                            setRenameValue(item.title);
                          }}
                          aria-label="Rename conversation"
                          title="Rename"
                          className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(item)}
                          aria-label="Delete conversation"
                          title="Delete"
                          className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <Modal open={Boolean(renaming)} title="Rename conversation" onClose={() => setRenaming(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renaming && renameValue.trim()) {
                void onRenameConversation(renaming.id, renameValue.trim()).then(() => setRenaming(null));
              }
            }}
            className="space-y-4"
          >
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              maxLength={120}
              className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRenaming(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={!renameValue.trim()}>
                Save title
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={Boolean(deleting)}
          title="Delete conversation"
          description={`Remove "${deleting?.title || ""}" permanently from your private chat history?`}
          onClose={() => setDeleting(null)}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (deleting) {
                  void onDeleteConversation(deleting.id).then(() => setDeleting(null));
                }
              }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      </div>
    </div>
  );
}
