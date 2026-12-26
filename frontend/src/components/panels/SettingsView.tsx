import { useEffect, useState } from "react";
import {
  Cpu,
  Database,
  Download,
  Globe,
  Lock,
  LogOut,
  Moon,
  Shield,
  Sliders,
  Sun,
  Trash2,
  User,
  Volume2,
} from "lucide-react";
import type { ThemeMode } from "../../hooks/useTheme.ts";
import type {
  AnswerLength,
  AppSettings,
  AuthenticatedAccount,
  ReasoningMode,
  ResponseLanguage,
} from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";
import { Modal } from "../common/Modal.tsx";

interface SettingsViewProps {
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  account: AuthenticatedAccount | null;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void> | void;
  onUpdateAccount: (input: {
    currentPassword: string;
    email?: string;
    newPassword?: string;
  }) => Promise<AuthenticatedAccount>;
  onDeleteAccount: (password: string) => Promise<void>;
  onOpenProfile: () => void;
  onSignOut: () => void;
  conversationCount: number;
  onExportJson: () => Promise<string>;
  onClearAllConversations: () => Promise<void>;
}

const MODES: Array<{ id: ReasoningMode; label: string; hint: string }> = [
  { id: "fast", label: "Fast", hint: "Concise replies optimized for speed" },
  { id: "balanced", label: "Balanced", hint: "Everyday blend of clarity and depth" },
  { id: "deep", label: "Deep", hint: "Thorough reasoning and structured breakdowns" },
];

const LANGUAGES: Array<{ id: ResponseLanguage; label: string; native: string }> = [
  { id: "en", label: "English", native: "English (US/IN)" },
  { id: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
];

const LENGTHS: Array<{ id: AnswerLength; label: string; hint: string }> = [
  { id: "short", label: "Short", hint: "Direct, concise summaries" },
  { id: "detailed", label: "Detailed", hint: "In-depth structured explanations" },
];

const VOICE_RATES: Array<{ value: number; label: string }> = [
  { value: 0.85, label: "0.85x" },
  { value: 1.0, label: "1.0x" },
  { value: 1.15, label: "1.15x" },
  { value: 1.25, label: "1.25x" },
];

const VOICE_PITCHES: Array<{ value: number; label: string }> = [
  { value: 0.9, label: "Low (0.9)" },
  { value: 1.0, label: "Normal (1.0)" },
  { value: 1.1, label: "Bright (1.1)" },
];

function ToggleSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={onToggle}
      className={`relative h-6 w-11 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 after:content-[''] after:absolute after:-inset-2.5 ${
        checked ? "bg-[#4F6EF7]" : "bg-slate-300 dark:bg-white/15"
      }`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function SettingsView({
  theme,
  onSetTheme,
  account,
  settings,
  onUpdateSettings,
  onUpdateAccount,
  onDeleteAccount,
  onOpenProfile,
  onSignOut,
  conversationCount,
  onExportJson,
  onClearAllConversations,
}: SettingsViewProps) {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [newEmail, setNewEmail] = useState(account?.email || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<{
    mongodb?: {
      connected?: boolean;
      configured?: boolean;
      databaseName?: string;
      activeRuntimeStore?: string;
      latencyMs?: number;
      error?: string | null;
    };
    pinecone?: {
      connected?: boolean;
      configured?: boolean;
      indexName?: string;
      namespace?: string;
      dimension?: number | null;
      namespaceVectorCount?: number | null;
      latencyMs?: number;
      error?: string | null;
    };
  } | null>(null);
  const [testingMongo, setTestingMongo] = useState(false);
  const [testingPinecone, setTestingPinecone] = useState(false);

  useEffect(() => {
    if (account?.email) {
      setNewEmail(account.email);
    }
  }, [account?.email]);

  useEffect(() => {
    fetch("/api/integrations/status")
      .then((res) => res.json())
      .then((data) => setIntegrationStatus(data))
      .catch(() => {});
  }, []);

  const handleTestMongodb = async () => {
    setTestingMongo(true);
    try {
      const res = await fetch("/api/integrations/mongodb/test", { method: "POST" });
      const data = await res.json();
      setIntegrationStatus((prev) => (prev ? { ...prev, mongodb: data } : { mongodb: data }));
      showFeedback(data.connected ? "MongoDB connected successfully!" : (data.error || "MongoDB connection failed."));
    } catch {
      showFeedback("Could not test MongoDB connection.");
    } finally {
      setTestingMongo(false);
    }
  };

  const handleTestPinecone = async () => {
    setTestingPinecone(true);
    try {
      const res = await fetch("/api/integrations/pinecone/test", { method: "POST" });
      const data = await res.json();
      setIntegrationStatus((prev) => (prev ? { ...prev, pinecone: data } : { pinecone: data }));
      showFeedback(data.connected ? "Pinecone index connected successfully!" : (data.error || "Pinecone connection failed."));
    } catch {
      showFeedback("Could not test Pinecone connection.");
    } finally {
      setTestingPinecone(false);
    }
  };

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const json = await onExportJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `aivo-ai-conversations-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      showFeedback("Private conversation export downloaded.");
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : "Could not export conversations.");
    } finally {
      setExporting(false);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await onClearAllConversations();
      setConfirmClearOpen(false);
      showFeedback("All saved conversations cleared from your account.");
    } finally {
      setClearing(false);
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError(null);

    if (!currentPassword) {
      setAccountError("Enter your current password to confirm account changes.");
      return;
    }

    const emailChanged =
      newEmail.trim().toLowerCase() !== (account?.email || "").toLowerCase();
    const wantsNewPassword = newPassword.length > 0;

    if (!emailChanged && !wantsNewPassword) {
      setAccountError("Update your email or enter a new password before saving.");
      return;
    }

    setAccountSaving(true);
    try {
      const updated = await onUpdateAccount({
        currentPassword,
        email: emailChanged ? newEmail.trim() : undefined,
        newPassword: wantsNewPassword ? newPassword : undefined,
      });
      setNewEmail(updated.email);
      setCurrentPassword("");
      setNewPassword("");
      showFeedback("Account credentials updated.");
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : "Could not update account.");
    } finally {
      setAccountSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError("Enter your password to permanently delete your account.");
      return;
    }
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete account.");
      setDeletingAccount(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Appearance, language, voice, response behavior, account security, and privacy controls synced privately to your account.
          </p>
        </div>

        {feedback && (
          <AlertBanner tone="info" message={feedback} onDismiss={() => setFeedback(null)} />
        )}

        {/* 01. Appearance & Layout */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              01. Appearance &amp; Layout
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose your preferred workspace theme and message spacing.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSetTheme("dark")}
              className={`flex items-center gap-3 rounded-xl p-4 border text-left transition-all cursor-pointer ${
                theme === "dark"
                  ? "border-[#4F6EF7] bg-[#4F6EF7]/10 text-slate-900 dark:text-white"
                  : "border-slate-200 dark:border-white/8 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/4"
              }`}
            >
              <Moon className="h-5 w-5 shrink-0 text-[#4F6EF7]" />
              <div>
                <div className="text-sm font-semibold">Dark Mode</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Obsidian slate canvas</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSetTheme("light")}
              className={`flex items-center gap-3 rounded-xl p-4 border text-left transition-all cursor-pointer ${
                theme === "light"
                  ? "border-[#4F6EF7] bg-[#4F6EF7]/10 text-slate-900 dark:text-white"
                  : "border-slate-200 dark:border-white/8 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/4"
              }`}
            >
              <Sun className="h-5 w-5 shrink-0 text-amber-500" />
              <div>
                <div className="text-sm font-semibold">Light Mode</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Crisp porcelain canvas</div>
              </div>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-white/6 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Compact message spacing
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Tighten vertical spacing between messages inside chat threads.
              </div>
            </div>
            <ToggleSwitch
              checked={settings.compactMessages}
              label="Compact message spacing"
              onToggle={() => void onUpdateSettings({ compactMessages: !settings.compactMessages })}
            />
          </div>
        </section>

        {/* 02. Language Selection */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-4">
          <div className="flex items-start gap-2.5">
            <Globe className="h-4 w-4 text-[#4F6EF7] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                02. Language Selection
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Default language for AI replies and the Voice Assistant.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => void onUpdateSettings({ defaultLanguage: lang.id })}
                className={`rounded-xl p-3.5 text-left border transition-colors cursor-pointer ${
                  settings.defaultLanguage === lang.id
                    ? "border-[#4F6EF7] bg-[#4F6EF7]/10"
                    : "border-slate-200 dark:border-white/8 hover:bg-slate-50 dark:hover:bg-white/4"
                }`}
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{lang.label}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{lang.native}</div>
              </button>
            ))}
          </div>
        </section>

        {/* 03. Voice Preferences */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <Volume2 className="h-4 w-4 text-[#4F6EF7] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                03. Voice Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Configure spoken playback inside the AI Voice Assistant.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Auto-speak AI replies
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Automatically read responses aloud after each voice turn.
              </div>
            </div>
            <ToggleSwitch
              checked={settings.voiceAutoSpeak}
              label="Auto-speak AI replies"
              onToggle={() => void onUpdateSettings({ voiceAutoSpeak: !settings.voiceAutoSpeak })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-white/6">
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Speech speed
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {VOICE_RATES.map((rate) => (
                  <button
                    key={rate.value}
                    type="button"
                    onClick={() => void onUpdateSettings({ voiceRate: rate.value })}
                    className={`min-h-[40px] sm:min-h-0 sm:py-2 px-2 rounded-lg text-xs font-medium border tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                      Math.abs((settings.voiceRate || 1.0) - rate.value) < 0.02
                        ? "border-[#4F6EF7] bg-[#4F6EF7]/12 text-[#3B5BDB] dark:text-[#8BA4FF]"
                        : "border-slate-200 dark:border-white/8 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/4"
                    }`}
                  >
                    {rate.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Voice pitch
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {VOICE_PITCHES.map((pitch) => (
                  <button
                    key={pitch.value}
                    type="button"
                    onClick={() => void onUpdateSettings({ voicePitch: pitch.value })}
                    className={`min-h-[40px] sm:min-h-0 sm:py-2 px-2 rounded-lg text-xs font-medium border tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                      Math.abs((settings.voicePitch || 1.0) - pitch.value) < 0.02
                        ? "border-[#4F6EF7] bg-[#4F6EF7]/12 text-[#3B5BDB] dark:text-[#8BA4FF]"
                        : "border-slate-200 dark:border-white/8 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/4"
                    }`}
                  >
                    {pitch.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 04. Response Preferences */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <Sliders className="h-4 w-4 text-[#4F6EF7] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                04. Response Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Applied automatically whenever you start a new chat.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Default reasoning mode
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ defaultMode: m.id })}
                  className={`rounded-xl p-3 text-left border transition-colors cursor-pointer ${
                    settings.defaultMode === m.id
                      ? "border-[#4F6EF7] bg-[#4F6EF7]/10"
                      : "border-slate-200 dark:border-white/8 hover:bg-slate-50 dark:hover:bg-white/4"
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{m.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{m.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Default answer length
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LENGTHS.map((len) => (
                <button
                  key={len.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ defaultAnswerLength: len.id })}
                  className={`rounded-xl p-3 text-left border transition-colors cursor-pointer ${
                    settings.defaultAnswerLength === len.id
                      ? "border-[#4F6EF7] bg-[#4F6EF7]/10"
                      : "border-slate-200 dark:border-white/8 hover:bg-slate-50 dark:hover:bg-white/4"
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{len.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{len.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-white/6 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Ground chats with Document Library
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Enable private document context retrieval by default on new conversations.
              </div>
            </div>
            <ToggleSwitch
              checked={settings.defaultUseKnowledge}
              label="Ground chats with Document Library"
              onToggle={() =>
                void onUpdateSettings({ defaultUseKnowledge: !settings.defaultUseKnowledge })
              }
            />
          </div>
        </section>

        {/* 05. Account Settings */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <User className="h-4 w-4 text-[#4F6EF7] mt-1 shrink-0" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  05. Account Settings
                </h2>
                {account && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Signed in as <span className="font-medium text-slate-700 dark:text-slate-200">{account.email}</span> · Member since{" "}
                    {new Date(account.createdAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={onOpenProfile} className="whitespace-nowrap">
                Edit Profile
              </Button>
              <Button variant="ghost" size="sm" onClick={onSignOut} className="whitespace-nowrap">
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </Button>
            </div>
          </div>

          <form onSubmit={handleAccountSubmit} className="space-y-4 pt-3 border-t border-slate-200 dark:border-white/6">
            {accountError && (
              <AlertBanner
                tone="error"
                message={accountError}
                onDismiss={() => setAccountError(null)}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Account email
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  maxLength={160}
                  className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  New password (optional)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  maxLength={128}
                  placeholder="At least 8 characters"
                  className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1 max-w-sm">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Current password (required to save changes)
                </label>
                <div className="relative">
                  <Lock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    maxLength={128}
                    placeholder="Enter current password"
                    className="w-full h-10 pl-9 pr-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
                  />
                </div>
              </div>

              <Button
                variant="primary"
                size="sm"
                type="submit"
                disabled={accountSaving}
                className="whitespace-nowrap shrink-0"
              >
                {accountSaving ? "Updating..." : "Update credentials"}
              </Button>
            </div>
          </form>
        </section>

        {/* 06. Privacy Settings */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <Shield className="h-4 w-4 text-[#4F6EF7] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                06. Privacy Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Your data is strictly isolated to your authenticated account. {conversationCount}{" "}
                {conversationCount === 1 ? "conversation" : "conversations"} currently saved.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/6">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Auto-save chat conversations
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  When disabled, new chats run in temporary private mode and are never stored in history.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.saveChatHistory}
                label="Auto-save chat conversations"
                onToggle={() =>
                  void onUpdateSettings({ saveChatHistory: !settings.saveChatHistory })
                }
              />
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Index uploaded documents for private RAG
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  When disabled, document uploads are analyzed once without persisting embeddings or metadata.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.indexUploadedDocuments}
                label="Index uploaded documents for private RAG"
                onToggle={() =>
                  void onUpdateSettings({
                    indexUploadedDocuments: !settings.indexUploadedDocuments,
                  })
                }
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-white/6 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleExport()}
              disabled={conversationCount === 0 || exporting}
              className="whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>{exporting ? "Exporting..." : "Export chats (JSON)"}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmClearOpen(true)}
              disabled={conversationCount === 0}
              className="whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear chat history</span>
            </Button>

            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setDeletePassword("");
                setDeleteError(null);
                setConfirmDeleteOpen(true);
              }}
              className="whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete account &amp; all data</span>
            </Button>
          </div>
        </section>

        {/* 07. Database & Vector Integrations */}
        <section className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-4 sm:p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <Cpu className="h-4 w-4 text-[#4F6EF7] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                07. Database &amp; Vector Integrations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verify MongoDB Atlas persistence and Pinecone vector search index (aivo-ai-index).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* MongoDB Card */}
            <div className="rounded-xl border border-slate-200 dark:border-white/8 p-4 space-y-3 bg-slate-50/50 dark:bg-white/2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#4F6EF7]" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">MongoDB Atlas</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                  integrationStatus?.mongodb?.connected
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                }`}>
                  {integrationStatus?.mongodb?.connected ? "Connected" : (integrationStatus?.mongodb?.configured ? "Configured / Untested" : "Not Configured")}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <div>Database: <span className="font-mono text-slate-700 dark:text-slate-300">{integrationStatus?.mongodb?.databaseName || "aivo_ai"}</span></div>
                <div>Store: <span className="font-mono text-slate-700 dark:text-slate-300">{integrationStatus?.mongodb?.activeRuntimeStore || "memory_fallback"}</span></div>
                {integrationStatus?.mongodb?.latencyMs !== undefined && integrationStatus?.mongodb?.latencyMs !== null && (
                  <div>Latency: <span className="font-mono text-slate-700 dark:text-slate-300">{integrationStatus.mongodb.latencyMs} ms</span></div>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleTestMongodb()}
                disabled={testingMongo}
                className="w-full justify-center"
              >
                {testingMongo ? "Testing MongoDB..." : "Test MongoDB Connection"}
              </Button>
            </div>

            {/* Pinecone Card */}
            <div className="rounded-xl border border-slate-200 dark:border-white/8 p-4 space-y-3 bg-slate-50/50 dark:bg-white/2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-[#4F6EF7]" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">Pinecone Vector Index</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                  integrationStatus?.pinecone?.connected
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                }`}>
                  {integrationStatus?.pinecone?.connected ? "Connected" : (integrationStatus?.pinecone?.configured ? "Configured / Untested" : "Not Configured")}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <div>Index: <span className="font-mono text-slate-700 dark:text-slate-300">aivo-ai-index</span></div>
                <div>Namespace: <span className="font-mono text-slate-700 dark:text-slate-300">{integrationStatus?.pinecone?.namespace || "aivo-default"}</span></div>
                {integrationStatus?.pinecone?.dimension !== undefined && integrationStatus?.pinecone?.dimension !== null && (
                  <div>Dimension &amp; Metric: <span className="font-mono text-slate-700 dark:text-slate-300">{integrationStatus.pinecone.dimension} dim / Cosine</span></div>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleTestPinecone()}
                disabled={testingPinecone}
                className="w-full justify-center"
              >
                {testingPinecone ? "Testing Pinecone..." : "Test Pinecone Connection"}
              </Button>
            </div>
          </div>
        </section>

        <Modal
          open={confirmClearOpen}
          title="Clear all conversations"
          description="This permanently removes every saved conversation from your private account."
          onClose={() => setConfirmClearOpen(false)}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirmClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={clearing}
              onClick={() => void handleClear()}
            >
              {clearing ? "Clearing..." : "Clear everything"}
            </Button>
          </div>
        </Modal>

        <Modal
          open={confirmDeleteOpen}
          title="Delete account and all private data"
          description="This permanently deletes your account, profile, saved conversations, messages, and uploaded document metadata."
          onClose={() => setConfirmDeleteOpen(false)}
        >
          <form onSubmit={handleDeleteAccount} className="space-y-4 pt-1">
            {deleteError && (
              <AlertBanner
                tone="error"
                message={deleteError}
                onDismiss={() => setDeleteError(null)}
              />
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Confirm your password
              </label>
              <input
                type="password"
                autoFocus
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter account password"
                className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-red-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" type="submit" disabled={deletingAccount}>
                {deletingAccount ? "Deleting..." : "Permanently delete"}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </div>
  );
}
