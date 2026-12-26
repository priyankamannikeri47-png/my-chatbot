import { useCallback, useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { Sidebar } from "./components/layout/Sidebar.tsx";
import { TopBar } from "./components/layout/TopBar.tsx";
import { HomeDashboard } from "./components/home/HomeDashboard.tsx";
import { WelcomeScreen } from "./components/chat/WelcomeScreen.tsx";
import { ChatThread } from "./components/chat/ChatThread.tsx";
import { ChatComposer } from "./components/chat/ChatComposer.tsx";
import { KnowledgeView } from "./components/panels/KnowledgeView.tsx";
import { ArchitectureView } from "./components/panels/ArchitectureView.tsx";
import { ChatHistoryView } from "./components/panels/ChatHistoryView.tsx";
import { SettingsView } from "./components/panels/SettingsView.tsx";
import { ProfileView } from "./components/panels/ProfileView.tsx";
import { HelpSupportView } from "./components/panels/HelpSupportView.tsx";
import { VoiceWorkspace } from "./components/workspaces/VoiceWorkspace.tsx";
import { ExploreToolsHub } from "./components/workspaces/ExploreToolsHub.tsx";
import { WritingWorkspace } from "./components/workspaces/WritingWorkspace.tsx";
import { SummarizerWorkspace } from "./components/workspaces/SummarizerWorkspace.tsx";
import { StudyWorkspace } from "./components/workspaces/StudyWorkspace.tsx";
import { DocumentWorkspace } from "./components/workspaces/DocumentWorkspace.tsx";
import { VisionWorkspace } from "./components/workspaces/VisionWorkspace.tsx";
import { ImageGenWorkspace } from "./components/workspaces/ImageGenWorkspace.tsx";
import { CodingWorkspace } from "./components/workspaces/CodingWorkspace.tsx";
import { SearchWorkspace } from "./components/workspaces/SearchWorkspace.tsx";
import { TranslateWorkspace } from "./components/workspaces/TranslateWorkspace.tsx";
import { SignedOutScreen } from "./components/auth/SignedOutScreen.tsx";
import { Modal } from "./components/common/Modal.tsx";
import { Button } from "./components/common/Button.tsx";
import { useTheme } from "./hooks/useTheme.ts";
import { useConversations } from "./hooks/useConversations.ts";
import { useChatStream } from "./hooks/useChatStream.ts";
import { useUserPreferences } from "./hooks/useUserPreferences.ts";
import type {
  AnswerLength,
  ReasoningMode,
  ResponseLanguage,
  WorkspaceView,
} from "./types/index.ts";

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const handleThemeFromServer = useCallback(
    (serverTheme: "light" | "dark") => {
      setTheme(serverTheme);
    },
    [setTheme],
  );

  const {
    account,
    isAuthenticated,
    isSignedOut,
    authNotice,
    profile,
    settings,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    register,
    login,
    signOut,
    updateProfile,
    updateSettings,
    updateAccount,
    deleteAccount,
  } = useUserPreferences(handleThemeFromServer);

  const {
    summaries,
    activeId,
    activeDetail,
    searchQuery,
    isLoading: historyLoading,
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
  } = useConversations(account?.id ?? null);

  const {
    isStreaming,
    streamingContent,
    streamingCitations,
    pendingUserMessage,
    errorMessage,
    sendMessage,
    stopGeneration,
    clearError,
  } = useChatStream();

  const [activeView, setActiveView] = useState<WorkspaceView>("home");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [mode, setMode] = useState<ReasoningMode>(settings.defaultMode);
  const [language, setLanguage] = useState<ResponseLanguage>(settings.defaultLanguage);
  const [answerLength, setAnswerLength] = useState<AnswerLength>(settings.defaultAnswerLength);
  const [useKnowledge, setUseKnowledge] = useState(settings.defaultUseKnowledge);

  // Sync active defaults whenever user settings load or update for the signed-in account
  useEffect(() => {
    setMode(settings.defaultMode);
    setLanguage(settings.defaultLanguage);
    setAnswerLength(settings.defaultAnswerLength);
    setUseKnowledge(settings.defaultUseKnowledge);
  }, [
    account?.id,
    settings.defaultMode,
    settings.defaultLanguage,
    settings.defaultAnswerLength,
    settings.defaultUseKnowledge,
  ]);

  // Sync mode when switching conversations
  useEffect(() => {
    if (activeDetail?.mode) {
      setMode(activeDetail.mode);
    }
  }, [activeDetail?.id, activeDetail?.mode]);

  if (isSignedOut || !isAuthenticated) {
    return (
      <SignedOutScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        notice={authNotice}
        onLogin={async (creds) => {
          const session = await login(creds);
          setActiveView("home");
          return session;
        }}
        onRegister={async (creds) => {
          const session = await register(creds);
          setActiveView("home");
          return session;
        }}
      />
    );
  }

  const handleThemeToggle = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    void updateSettings({ theme: nextTheme });
  };

  const handleModeChange = (nextMode: ReasoningMode) => {
    setMode(nextMode);
    void updateConversationMode(activeId, nextMode);
  };

  const handleLanguageChange = (nextLang: ResponseLanguage) => {
    setLanguage(nextLang);
    void updateSettings({ defaultLanguage: nextLang });
  };

  const handleAnswerLengthChange = (nextLength: AnswerLength) => {
    setAnswerLength(nextLength);
    void updateSettings({ defaultAnswerLength: nextLength });
  };

  const handleOpenWorkspace = (view: WorkspaceView) => {
    stopGeneration();
    clearError();
    setActiveView(view);
  };

  const handleNewChat = () => {
    stopGeneration();
    clearError();
    startNewChat();
    setMode(settings.defaultMode);
    setUseKnowledge(settings.defaultUseKnowledge);
    setActiveView("chat");
  };

  const handleSendFromHome = (prompt: string) => {
    stopGeneration();
    clearError();
    startNewChat();
    setActiveView("chat");
    void sendMessage({
      conversationId: null,
      prompt,
      mode,
      language,
      answerLength,
      useKnowledge,
      history: [],
      onConversationReady: upsertLocalConversation,
      onRefreshList: refreshList,
    });
  };

  const handleSend = (prompt: string) => {
    setActiveView("chat");
    void sendMessage({
      conversationId: activeId,
      prompt,
      mode,
      language,
      answerLength,
      useKnowledge,
      history: getHistoryForConversation(activeId),
      onConversationReady: upsertLocalConversation,
      onRefreshList: refreshList,
    });
  };

  const handleRegenerateLast = () => {
    if (!activeDetail || isStreaming) return;
    const msgs = activeDetail.messages;
    const lastAssistantIdx = [...msgs].map((m) => m.role).lastIndexOf("assistant");
    const lastUser = [...msgs]
      .slice(0, lastAssistantIdx === -1 ? msgs.length : lastAssistantIdx)
      .reverse()
      .find((m) => m.role === "user");
    if (!lastUser) return;

    const targetAssistant = lastAssistantIdx >= 0 ? msgs[lastAssistantIdx] : undefined;

    void sendMessage({
      conversationId: activeDetail.id,
      prompt: lastUser.content,
      mode,
      language,
      answerLength,
      useKnowledge,
      replaceFromMessageId: targetAssistant?.id,
      skipUserAppend: Boolean(targetAssistant),
      history: msgs
        .slice(0, lastAssistantIdx === -1 ? msgs.length : lastAssistantIdx)
        .filter(
          (m): m is typeof m & { role: "user" | "assistant" } =>
            m.role === "user" || m.role === "assistant",
        )
        .map((m) => ({ role: m.role, content: m.content })),
      onConversationReady: upsertLocalConversation,
      onRefreshList: refreshList,
    });
  };

  const handleEditMessage = (messageId: string, nextContent: string) => {
    if (!activeDetail || isStreaming) return;
    const idx = activeDetail.messages.findIndex((m) => m.id === messageId);
    const priorHistory =
      idx >= 0
        ? activeDetail.messages
            .slice(0, idx)
            .filter(
              (m): m is typeof m & { role: "user" | "assistant" } =>
                m.role === "user" || m.role === "assistant",
            )
            .map((m) => ({ role: m.role, content: m.content }))
        : [];

    void sendMessage({
      conversationId: activeDetail.id,
      prompt: nextContent,
      mode,
      language,
      answerLength,
      useKnowledge,
      replaceFromMessageId: messageId,
      history: priorHistory,
      onConversationReady: upsertLocalConversation,
      onRefreshList: refreshList,
    });
  };

  const handleDeleteMessage = (messageId: string) => {
    if (!activeDetail || isStreaming) return;
    void deleteMessageFromConversation(activeDetail.id, messageId);
  };

  const confirmLogout = async () => {
    stopGeneration();
    clearError();
    setLogoutModalOpen(false);
    await signOut();
    setActiveView("home");
  };

  const messages = activeDetail?.messages || [];
  const hasMessages = messages.length > 0 || Boolean(pendingUserMessage) || isStreaming;
  const pinnedCount = summaries.filter((s) => s.pinned).length;
  const isEphemeralChat =
    !settings.saveChatHistory || Boolean(activeDetail?.id.startsWith("temp_"));

  const renderWorkspace = () => {
    switch (activeView) {
      case "home":
        return (
          <HomeDashboard
            mode={mode}
            onModeChange={handleModeChange}
            onStartChat={handleSendFromHome}
            onOpenWorkspace={handleOpenWorkspace}
          />
        );
      case "history":
        return (
          <ChatHistoryView
            summaries={summaries}
            isLoading={historyLoading}
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            autoSaveEnabled={settings.saveChatHistory}
            onOpenSettings={() => handleOpenWorkspace("settings")}
            onSelectConversation={(id) => {
              stopGeneration();
              clearError();
              void selectConversation(id);
              setActiveView("chat");
            }}
            onNewChat={handleNewChat}
            onRenameConversation={renameConversation}
            onTogglePinConversation={togglePinConversation}
            onDeleteConversation={deleteConversation}
          />
        );
      case "tools":
        return <ExploreToolsHub onOpenTool={handleOpenWorkspace} />;
      case "voice":
        return (
          <VoiceWorkspace
            autoSpeak={settings.voiceAutoSpeak}
            voiceRate={settings.voiceRate}
            voicePitch={settings.voicePitch}
            language={language}
            onLanguageChange={handleLanguageChange}
          />
        );
      case "writing":
        return <WritingWorkspace onNavigate={handleOpenWorkspace} />;
      case "coding":
        return <CodingWorkspace onNavigate={handleOpenWorkspace} />;
      case "translate":
        return <TranslateWorkspace onNavigate={handleOpenWorkspace} />;
      case "summarizer":
        return <SummarizerWorkspace onNavigate={handleOpenWorkspace} />;
      case "study":
        return <StudyWorkspace onNavigate={handleOpenWorkspace} />;
      case "document":
        return <DocumentWorkspace onNavigate={handleOpenWorkspace} />;
      case "vision":
        return <VisionWorkspace />;
      case "image-gen":
        return <ImageGenWorkspace onNavigate={handleOpenWorkspace} />;
      case "search":
        return <SearchWorkspace onNavigate={handleOpenWorkspace} />;
      case "knowledge":
        return <KnowledgeView />;
      case "architecture":
        return <ArchitectureView />;
      case "settings":
        return (
          <SettingsView
            theme={theme}
            onSetTheme={(nextTheme) => {
              setTheme(nextTheme);
              void updateSettings({ theme: nextTheme });
            }}
            account={account}
            settings={settings}
            onUpdateSettings={async (patch) => {
              await updateSettings(patch);
              if (patch.defaultMode) setMode(patch.defaultMode);
              if (patch.defaultLanguage) setLanguage(patch.defaultLanguage);
              if (patch.defaultAnswerLength) setAnswerLength(patch.defaultAnswerLength);
              if (patch.defaultUseKnowledge !== undefined) {
                setUseKnowledge(patch.defaultUseKnowledge);
              }
            }}
            onUpdateAccount={updateAccount}
            onDeleteAccount={deleteAccount}
            onOpenProfile={() => handleOpenWorkspace("profile")}
            onSignOut={() => setLogoutModalOpen(true)}
            conversationCount={summaries.length}
            onExportJson={exportConversationsJson}
            onClearAllConversations={clearAllConversations}
          />
        );
      case "profile":
        return (
          <ProfileView
            profile={profile}
            onUpdateProfile={updateProfile}
            onOpenAccountSettings={() => handleOpenWorkspace("settings")}
            totalConversations={summaries.length}
            pinnedConversations={pinnedCount}
          />
        );
      case "help":
        return <HelpSupportView onOpenView={handleOpenWorkspace} />;
      case "chat":
      default:
        return (
          <div className="flex-1 min-h-0 min-w-0 flex flex-col">
            {isEphemeralChat && (
              <div className="px-4 md:px-6 pt-2.5">
                <div className="mx-auto max-w-3xl rounded-xl px-3.5 py-2 bg-amber-50/85 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                  <span className="inline-flex items-center gap-2">
                    <Shield className="h-3.5 w-3.5 shrink-0" />
                    Temporary private chat: auto-save is paused in Privacy Settings.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenWorkspace("settings")}
                    className="font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Privacy
                  </button>
                </div>
              </div>
            )}

            {hasMessages ? (
              <ChatThread
                messages={messages}
                pendingUserMessage={pendingUserMessage}
                streamingContent={streamingContent}
                streamingCitations={streamingCitations}
                isStreaming={isStreaming}
                compact={settings.compactMessages}
                errorMessage={errorMessage}
                onClearError={clearError}
                onRegenerateLast={handleRegenerateLast}
                onEditMessage={handleEditMessage}
                onDeleteMessage={handleDeleteMessage}
              />
            ) : (
              <WelcomeScreen onSelectPrompt={handleSend} />
            )}

            <ChatComposer
              mode={mode}
              language={language}
              answerLength={answerLength}
              useKnowledge={useKnowledge}
              isStreaming={isStreaming}
              onModeChange={handleModeChange}
              onLanguageChange={handleLanguageChange}
              onAnswerLengthChange={handleAnswerLengthChange}
              onToggleKnowledge={() => setUseKnowledge((prev) => !prev)}
              onSend={handleSend}
              onStop={stopGeneration}
            />
          </div>
        );
    }
  };

  return (
    <div className="h-[100dvh] w-full max-w-full flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapsed}
        openMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeView={activeView}
        onViewChange={handleOpenWorkspace}
        summaries={summaries}
        activeId={activeId}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onSelectConversation={(id) => {
          stopGeneration();
          clearError();
          void selectConversation(id);
        }}
        onNewChat={handleNewChat}
        onRenameConversation={renameConversation}
        onTogglePinConversation={togglePinConversation}
        onDeleteConversation={deleteConversation}
        profile={profile}
        onRequestLogout={() => setLogoutModalOpen(true)}
      />

      <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <TopBar
          activeView={activeView}
          conversationId={activeId}
          conversationTitle={activeDetail?.title}
          onRenameConversation={renameConversation}
          theme={theme}
          onToggleTheme={handleThemeToggle}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onGoHome={() => handleOpenWorkspace("home")}
          onNewChat={handleNewChat}
        />

        <div key={activeView} className="flex-1 min-h-0 min-w-0 flex flex-col aivo-workspace-enter">
          {renderWorkspace()}
        </div>
      </main>

      <Modal
        open={logoutModalOpen}
        title="Sign out of AIVO AI"
        description="Your private conversations and settings stay safely stored on your account. Sign back in anytime with your email and password."
        onClose={() => setLogoutModalOpen(false)}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" size="sm" onClick={() => setLogoutModalOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={() => void confirmLogout()}>
            Sign out
          </Button>
        </div>
      </Modal>
    </div>
  );
}
