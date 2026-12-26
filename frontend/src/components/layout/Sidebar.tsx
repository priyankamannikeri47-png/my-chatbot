import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  BookOpen,
  Compass,
  HelpCircle,
  History,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { AivoLogo } from "../brand/AivoLogo.tsx";
import type { ConversationSummary, UserProfile, WorkspaceView } from "../../types/index.ts";
import { Modal } from "../common/Modal.tsx";
import { Button } from "../common/Button.tsx";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  openMobile: boolean;
  onCloseMobile: () => void;
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  summaries: ConversationSummary[];
  activeId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onTogglePinConversation: (id: string, nextPinned: boolean) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  profile: UserProfile;
  onRequestLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function bucketLabel(item: ConversationSummary): string {
  if (item.pinned) return "Pinned";
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOf7Days = startOfToday - 86_400_000 * 6;
  const ts = new Date(item.updatedAt).getTime();

  if (ts >= startOfToday) return "Today";
  if (ts >= startOfYesterday) return "Yesterday";
  if (ts >= startOf7Days) return "Previous 7 days";
  return "Earlier";
}

const BUCKET_ORDER = ["Pinned", "Today", "Yesterday", "Previous 7 days", "Earlier"];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  openMobile,
  onCloseMobile,
  activeView,
  onViewChange,
  summaries,
  activeId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  profile,
  onRequestLogout,
}: SidebarProps) {
  const [renaming, setRenaming] = useState<ConversationSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<ConversationSummary | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusSearchRef = useRef(false);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!openMobile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openMobile, onCloseMobile]);

  // Auto-focus search input after expanding from collapsed state
  useEffect(() => {
    if (!collapsed && pendingFocusSearchRef.current) {
      pendingFocusSearchRef.current = false;
      window.setTimeout(() => searchInputRef.current?.focus(), 140);
    }
  }, [collapsed]);

  const grouped = useMemo(() => {
    const map = new Map<string, ConversationSummary[]>();
    for (const item of summaries) {
      const label = bucketLabel(item);
      const bucket = map.get(label) || [];
      bucket.push(item);
      map.set(label, bucket);
    }
    return BUCKET_ORDER.filter((label) => map.has(label)).map((label) => ({
      label,
      items: map.get(label)!,
    }));
  }, [summaries]);

  const handleCollapsedSearchClick = () => {
    pendingFocusSearchRef.current = true;
    onToggleCollapse();
  };

  const primaryNav: Array<{
    id: WorkspaceView;
    label: string;
    icon: typeof Compass;
    matchViews: WorkspaceView[];
  }> = [
    {
      id: "tools",
      label: "Explore AI Tools",
      icon: Compass,
      matchViews: [
        "tools",
        "writing",
        "coding",
        "translate",
        "summarizer",
        "study",
        "image-gen",
        "search",
        "document",
      ],
    },
    {
      id: "history",
      label: "Chat History",
      icon: History,
      matchViews: ["history"],
    },
    {
      id: "voice",
      label: "AI Voice Assistant",
      icon: AudioLines,
      matchViews: ["voice"],
    },
    {
      id: "knowledge",
      label: "Document Library",
      icon: BookOpen,
      matchViews: ["knowledge"],
    },
  ];

  const footerNav: Array<{
    id: WorkspaceView;
    label: string;
    icon: typeof Settings;
  }> = [
    { id: "settings", label: "Settings", icon: Settings },
    { id: "help", label: "Help and Support", icon: HelpCircle },
  ];

  const renderSidebarContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full bg-[#EEF2F7] dark:bg-[#0E121B] border-r border-slate-200 dark:border-white/8 select-none overflow-hidden">
      {/* Header: Brand + Collapse / Close */}
      <div
        className={`h-14 flex items-center border-b border-slate-200/80 dark:border-white/6 shrink-0 ${
          isCompact ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        {!isCompact && (
          <button
            type="button"
            onClick={() => {
              onViewChange("home");
              onCloseMobile();
            }}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6EF7] rounded-lg"
          >
            <AivoLogo size={26} wordmarkSize="sm" />
          </button>
        )}

        {/* Desktop collapse button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={isCompact ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
        >
          {isCompact ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        {/* Mobile drawer close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* 1. New Chat + 3. Search Conversations */}
      <div className={`p-3 space-y-2.5 shrink-0 ${isCompact ? "flex flex-col items-center px-2" : ""}`}>
        {isCompact ? (
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            title="New Chat"
            aria-label="New Chat"
            className="h-10 w-10 rounded-xl bg-[#4F6EF7] text-white hover:bg-[#3F5CE0] inline-flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
        ) : (
          <Button
            variant="primary"
            className="w-full justify-center"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </Button>
        )}

        {isCompact ? (
          <button
            type="button"
            onClick={handleCollapsedSearchClick}
            title="Search Conversations"
            aria-label="Search Conversations"
            className="h-9 w-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/8 inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Search className="h-4 w-4" />
          </button>
        ) : (
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
              className="w-full h-9 pl-8 pr-3 rounded-lg text-xs bg-white dark:bg-[#141926] border border-slate-200 dark:border-white/8 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]/70 transition-colors"
            />
          </div>
        )}
      </div>

      {/* Scrollable Middle: Primary Feature Nav + Chat History List */}
      <div className="flex-1 overflow-y-auto aivo-scroll min-h-0">
        <nav
          aria-label="Primary navigation"
          className={`pb-2 space-y-1 ${isCompact ? "px-2 flex flex-col items-center" : "px-3 border-b border-slate-200/80 dark:border-white/6"}`}
        >
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = item.matchViews.includes(activeView);
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  onViewChange(item.id);
                  onCloseMobile();
                }}
                className={`relative flex items-center rounded-xl text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                  isCompact ? "h-10 w-10 justify-center" : "w-full min-h-[42px] lg:min-h-0 gap-2.5 px-3 py-2"
                } ${
                  isActive
                    ? "bg-[#4F6EF7]/12 dark:bg-[#4F6EF7]/18 text-[#3B5BDB] dark:text-[#90A8FF] border border-[#4F6EF7]/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/65 dark:hover:bg-white/6 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCompact && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Inline Recent Chat History (Expanded Only) */}
        {!isCompact && (
          <div className="px-3 py-3 space-y-4">
            {grouped.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-500 dark:text-slate-500">
                {searchQuery
                  ? "No conversations match your search."
                  : "Recent chats will appear here."}
              </p>
            ) : (
              grouped.map((group) => (
                <div key={group.label}>
                  <div className="px-2 mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const isSelected = activeView === "chat" && activeId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                            isSelected
                              ? "bg-white dark:bg-[#171E2E] text-slate-950 dark:text-white border border-slate-200 dark:border-white/10"
                              : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/5 border border-transparent"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onViewChange("chat");
                              onSelectConversation(item.id);
                              onCloseMobile();
                            }}
                            className="flex-1 min-w-0 min-h-[36px] lg:min-h-0 text-left flex items-center gap-2 py-1 lg:py-0.5 cursor-pointer"
                          >
                            {item.pinned && (
                              <Pin className="h-3 w-3 text-[#4F6EF7] shrink-0" />
                            )}
                            <span className="truncate text-[13px] font-medium">
                              {item.title}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => void onTogglePinConversation(item.id, !item.pinned)}
                              title={item.pinned ? "Unpin chat" : "Pin chat"}
                              aria-label={item.pinned ? "Unpin chat" : "Pin chat"}
                              className="h-8 w-8 lg:h-6 lg:w-6 inline-flex items-center justify-center rounded-lg lg:rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Pin className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenaming(item);
                                setRenameValue(item.title);
                              }}
                              title="Rename chat"
                              aria-label="Rename chat"
                              className="h-8 w-8 lg:h-6 lg:w-6 inline-flex items-center justify-center rounded-lg lg:rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(item)}
                              title="Delete chat"
                              aria-label="Delete chat"
                              className="h-8 w-8 lg:h-6 lg:w-6 inline-flex items-center justify-center rounded-lg lg:rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bottom Utility Section: Settings, Help, Profile, Logout */}
      <div
        className={`border-t border-slate-200/80 dark:border-white/6 shrink-0 py-2.5 space-y-1 ${
          isCompact ? "px-2 flex flex-col items-center" : "px-3"
        }`}
      >
        {footerNav.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                onViewChange(item.id);
                onCloseMobile();
              }}
              className={`flex items-center rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                isCompact ? "h-9 w-9 justify-center" : "w-full min-h-[40px] lg:min-h-0 gap-2.5 px-3 py-1.5"
              } ${
                isActive
                  ? "bg-[#4F6EF7]/12 dark:bg-[#4F6EF7]/18 text-[#3B5BDB] dark:text-[#90A8FF] border border-[#4F6EF7]/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/65 dark:hover:bg-white/6 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCompact && <span className="truncate whitespace-nowrap">{item.label}</span>}
            </button>
          );
        })}

        {/* User Profile Row */}
        <button
          type="button"
          title="User Profile"
          aria-label="User Profile"
          aria-current={activeView === "profile" ? "page" : undefined}
          onClick={() => {
            onViewChange("profile");
            onCloseMobile();
          }}
          className={`flex items-center rounded-xl transition-colors cursor-pointer ${
            isCompact ? "h-10 w-10 justify-center mt-1" : "w-full min-h-[44px] lg:min-h-0 gap-2.5 px-2.5 py-2 mt-1"
          } ${
            activeView === "profile"
              ? "bg-white dark:bg-[#171E2E] border border-[#4F6EF7]/35"
              : "hover:bg-slate-200/65 dark:hover:bg-white/6 border border-transparent"
          }`}
        >
          <span
            style={{ backgroundColor: profile.accentColor }}
            className="h-7 w-7 rounded-lg text-white font-display text-xs font-semibold flex items-center justify-center shrink-0"
          >
            {getInitials(profile.name)}
          </span>
          {!isCompact && (
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.name}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {profile.role || "User Profile"}
              </span>
            </span>
          )}
        </button>

        {/* Logout */}
        <button
          type="button"
          title="Logout"
          aria-label="Logout"
          onClick={() => {
            onCloseMobile();
            onRequestLogout();
          }}
          className={`flex items-center rounded-xl text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/8 transition-colors cursor-pointer ${
            isCompact ? "h-9 w-9 justify-center" : "w-full min-h-[40px] lg:min-h-0 gap-2.5 px-3 py-1.5"
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCompact && <span className="truncate whitespace-nowrap">Logout</span>}
        </button>
      </div>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renaming)}
        title="Rename conversation"
        onClose={() => setRenaming(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (renaming && renameValue.trim()) {
              void onRenameConversation(renaming.id, renameValue.trim()).then(() =>
                setRenaming(null),
              );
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

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        title="Delete conversation"
        description={`"${deleting?.title || ""}" will be removed from your workspace history.`}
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
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          collapsed ? "w-[72px]" : "w-[272px]"
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile / Tablet slide-out drawer */}
      <div
        className={`fixed inset-0 z-40 lg:hidden flex transition-[opacity,visibility] duration-200 ${
          openMobile
            ? "opacity-100 visible pointer-events-auto"
            : "opacity-0 invisible pointer-events-none"
        }`}
        aria-hidden={!openMobile}
      >
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          onClick={onCloseMobile}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
          className={`relative z-10 w-[288px] max-w-[85vw] h-[100dvh] shadow-2xl transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            openMobile ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {renderSidebarContent(false)}
        </aside>
      </div>
    </>
  );
}
