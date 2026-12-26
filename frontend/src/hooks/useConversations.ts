import { useCallback, useEffect, useRef, useState } from "react";
import { aivoApi } from "../services/api.ts";
import type {
  ConversationDetail,
  ConversationSummary,
  ReasoningMode,
} from "../types/index.ts";

const LEGACY_CACHE_KEY = "aivo-ai-conversations-v1";

function toSummary(detail: ConversationDetail): ConversationSummary {
  const { messages: _messages, ...summary } = detail;
  return summary;
}

export function useConversations(authUserId: string | null) {
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeDetail, setActiveDetail] = useState<ConversationDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const detailsCacheRef = useRef<Map<string, ConversationDetail>>(new Map());

  // Remove any legacy shared browser cache so user conversations never leak across accounts
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_CACHE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Load conversations strictly for the currently authenticated user, and clear completely on sign-out
  useEffect(() => {
    detailsCacheRef.current.clear();
    setSummaries([]);
    setActiveId(null);
    setActiveDetail(null);
    setSearchQuery("");

    if (!authUserId) {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    setIsLoading(true);
    aivoApi
      .listConversations()
      .then((list) => {
        if (mounted) {
          setSummaries(list);
        }
      })
      .catch(() => {
        if (mounted) setSummaries([]);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [authUserId]);

  const refreshList = useCallback(
    async (query?: string) => {
      if (!authUserId) return;
      const q = query !== undefined ? query : searchQuery;
      try {
        const list = await aivoApi.listConversations(q);
        setSummaries(list);
      } catch {
        // Keep current list on transient error
      }
    },
    [authUserId, searchQuery],
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      void refreshList(value);
    },
    [refreshList],
  );

  const selectConversation = useCallback(async (id: string) => {
    setActiveId(id);
    const cached = detailsCacheRef.current.get(id);
    if (cached) {
      setActiveDetail(cached);
    }
    try {
      const fresh = await aivoApi.getConversation(id);
      detailsCacheRef.current.set(id, fresh);
      setActiveDetail(fresh);
    } catch {
      // Keep cached copy if available
    }
  }, []);

  const startNewChat = useCallback(() => {
    setActiveId(null);
    setActiveDetail(null);
  }, []);

  const upsertLocalConversation = useCallback(
    (detail: ConversationDetail, options?: { ephemeral?: boolean }) => {
      detailsCacheRef.current.set(detail.id, detail);
      setActiveId(detail.id);
      setActiveDetail(detail);

      // Private / incognito mode conversations are not added to saved history
      if (options?.ephemeral || detail.id.startsWith("temp_")) {
        return;
      }

      setSummaries((prev) => {
        const next = prev.filter((item) => item.id !== detail.id);
        return [toSummary(detail), ...next].sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        });
      });
    },
    [],
  );

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      const updated = await aivoApi.updateConversation(id, { title });
      const cached = detailsCacheRef.current.get(id);
      if (cached) {
        const next = { ...cached, title: updated.title, updatedAt: updated.updatedAt };
        detailsCacheRef.current.set(id, next);
        if (activeId === id) setActiveDetail(next);
      }
      await refreshList();
    },
    [activeId, refreshList],
  );

  const togglePinConversation = useCallback(
    async (id: string, nextPinned: boolean) => {
      const updated = await aivoApi.updateConversation(id, { pinned: nextPinned });
      const cached = detailsCacheRef.current.get(id);
      if (cached) {
        const next = { ...cached, pinned: updated.pinned, updatedAt: updated.updatedAt };
        detailsCacheRef.current.set(id, next);
        if (activeId === id) setActiveDetail(next);
      }
      await refreshList();
    },
    [activeId, refreshList],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      await aivoApi.deleteConversation(id);
      detailsCacheRef.current.delete(id);
      setSummaries((prev) => prev.filter((item) => item.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setActiveDetail(null);
      }
    },
    [activeId],
  );

  const getHistoryForConversation = useCallback((id: string | null) => {
    if (!id) return [];
    const detail = detailsCacheRef.current.get(id);
    if (!detail) return [];
    return detail.messages
      .filter(
        (m): m is typeof m & { role: "user" | "assistant" } =>
          m.role === "user" || m.role === "assistant",
      )
      .map((m) => ({ role: m.role, content: m.content }));
  }, []);

  const updateConversationMode = useCallback(
    async (id: string | null, mode: ReasoningMode) => {
      if (!id || id.startsWith("temp_")) return;
      try {
        await aivoApi.updateConversation(id, { mode });
        const cached = detailsCacheRef.current.get(id);
        if (cached) {
          const next = { ...cached, mode };
          detailsCacheRef.current.set(id, next);
          if (activeId === id) setActiveDetail(next);
        }
      } catch {
        // Non-blocking
      }
    },
    [activeId],
  );

  const clearAllConversations = useCallback(async () => {
    await aivoApi.clearAllConversations();
    detailsCacheRef.current.clear();
    setSummaries([]);
    setActiveId(null);
    setActiveDetail(null);
  }, []);

  const deleteMessageFromConversation = useCallback(
    async (conversationId: string, messageId: string) => {
      if (conversationId.startsWith("temp_")) {
        const cached = detailsCacheRef.current.get(conversationId);
        if (cached) {
          const nextMessages = cached.messages.filter((m) => m.id !== messageId);
          const next: ConversationDetail = {
            ...cached,
            messages: nextMessages,
            messageCount: nextMessages.length,
          };
          detailsCacheRef.current.set(conversationId, next);
          if (activeId === conversationId) setActiveDetail(next);
        }
        return;
      }

      const updated = await aivoApi.deleteMessage(conversationId, messageId);
      detailsCacheRef.current.set(conversationId, updated);
      if (activeId === conversationId) {
        setActiveDetail(updated);
      }
      await refreshList();
    },
    [activeId, refreshList],
  );

  const exportConversationsJson = useCallback(async (): Promise<string> => {
    const exported = await aivoApi.exportConversations();
    return JSON.stringify(exported, null, 2);
  }, []);

  return {
    summaries,
    activeId,
    activeDetail,
    searchQuery,
    isLoading,
    handleSearchChange,
    selectConversation,
    startNewChat,
    upsertLocalConversation,
    renameConversation,
    togglePinConversation,
    deleteConversation,
    deleteMessageFromConversation,
    clearAllConversations,
    exportConversationsJson,
    getHistoryForConversation,
    updateConversationMode,
    refreshList,
  };
}
