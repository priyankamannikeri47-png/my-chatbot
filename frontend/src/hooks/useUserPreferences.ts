import { useCallback, useEffect, useState } from "react";
import { aivoApi } from "../services/api.ts";
import type {
  AppSettings,
  AuthenticatedAccount,
  AuthSessionResponse,
  UserProfile,
} from "../types/index.ts";

const SIDEBAR_KEY = "aivo-ai-sidebar-collapsed-v1";
const LEGACY_PROFILE_KEY = "aivo-ai-profile-v1";
const LEGACY_SETTINGS_KEY = "aivo-ai-settings-v1";

const EMPTY_PROFILE: UserProfile = {
  name: "",
  role: "",
  email: "",
  bio: "",
  accentColor: "#4F6EF7",
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  defaultMode: "balanced",
  defaultLanguage: "en",
  defaultAnswerLength: "detailed",
  defaultUseKnowledge: true,
  voiceAutoSpeak: true,
  voiceRate: 1.0,
  voicePitch: 1.0,
  compactMessages: false,
  saveChatHistory: true,
  indexUploadedDocuments: true,
};

export function useUserPreferences(onThemeFromServer?: (theme: "light" | "dark") => void) {
  const [account, setAccount] = useState<AuthenticatedAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(SIDEBAR_KEY) === "true";
  });

  // Ensure legacy unauthenticated localStorage keys never leak personal data
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_PROFILE_KEY);
      window.localStorage.removeItem(LEGACY_SETTINGS_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage quota issues
    }
  }, [sidebarCollapsed]);

  const resetClientSession = useCallback((notice?: string) => {
    aivoApi.setAuthToken(null);
    setAccount(null);
    setProfile(EMPTY_PROFILE);
    setSettings(DEFAULT_SETTINGS);
    setAuthNotice(notice ?? null);
  }, []);

  useEffect(() => {
    aivoApi.setUnauthorizedHandler(() => {
      resetClientSession("Your session expired. Please sign in again.");
    });
    return () => aivoApi.setUnauthorizedHandler(null);
  }, [resetClientSession]);

  const applySession = useCallback(
    (session: AuthSessionResponse) => {
      setAuthNotice(null);
      setAccount(session.account);
      setProfile({
        name: session.profile.name,
        role: session.profile.role,
        email: session.account.email,
        bio: session.profile.bio,
        accentColor: session.profile.accentColor,
      });
      setSettings({
        ...DEFAULT_SETTINGS,
        ...session.preferences,
      });
      if (session.preferences.theme === "light" || session.preferences.theme === "dark") {
        onThemeFromServer?.(session.preferences.theme);
      }
    },
    [onThemeFromServer],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const session = await aivoApi.register(input);
      applySession(session);
      return session;
    },
    [applySession],
  );

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const session = await aivoApi.login(input);
      applySession(session);
      return session;
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    await aivoApi.logout();
    resetClientSession();
  }, [resetClientSession]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const next = { ...profile, ...patch };
      setProfile(next);
      if (account) {
        const res = await aivoApi.updateProfile({
          name: next.name,
          role: next.role,
          bio: next.bio,
          accentColor: next.accentColor,
        });
        setProfile((prev) => ({
          ...prev,
          name: res.profile.name,
          role: res.profile.role,
          bio: res.profile.bio,
          accentColor: res.profile.accentColor,
        }));
      }
    },
    [account, profile],
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      if (account) {
        const res = await aivoApi.updatePreferences(patch);
        setSettings((prev) => ({ ...prev, ...res.preferences }));
      }
    },
    [account, settings],
  );

  const updateAccount = useCallback(
    async (input: { currentPassword: string; email?: string; newPassword?: string }) => {
      const res = await aivoApi.updateAccount(input);
      setAccount(res.account);
      setProfile((prev) => ({ ...prev, email: res.account.email }));
      return res.account;
    },
    [],
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      await aivoApi.deleteAccount(password);
      resetClientSession("Your account and all private data have been deleted.");
    },
    [resetClientSession],
  );

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  return {
    account,
    isAuthenticated: Boolean(account),
    isSignedOut: !account,
    authNotice,
    profile,
    settings,
    sidebarCollapsed,
    setSidebarCollapsed,
    toggleSidebarCollapsed,
    register,
    login,
    signOut,
    updateProfile,
    updateSettings,
    updateAccount,
    deleteAccount,
  };
}
