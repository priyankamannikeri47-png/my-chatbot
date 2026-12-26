import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sun, User } from "lucide-react";
import { AivoLogo } from "../brand/AivoLogo.tsx";
import type { ThemeMode } from "../../hooks/useTheme.ts";
import type { AuthSessionResponse } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";

interface SignedOutScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogin: (input: { email: string; password: string }) => Promise<AuthSessionResponse>;
  onRegister: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<AuthSessionResponse>;
  notice?: string | null;
}

export function SignedOutScreen({
  theme,
  onToggleTheme,
  onLogin,
  onRegister,
  notice,
}: SignedOutScreenProps) {
  const [tab, setTab] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (tab === "register" && !name.trim()) {
      setError("Please enter your display name.");
      return;
    }

    setSubmitting(true);
    try {
      if (tab === "register") {
        await onRegister({ name: name.trim(), email: trimmedEmail, password });
      } else {
        await onLogin({ email: trimmedEmail, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100vh] w-full max-w-full overflow-y-auto aivo-scroll flex flex-col items-center justify-center px-4 py-8 sm:py-12 bg-[var(--bg-canvas)] aivo-hero-mesh relative">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        className="absolute top-4 right-4 sm:top-5 sm:right-5 h-10 w-10 rounded-xl bg-white/80 dark:bg-[#121722]/90 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-4 sm:space-y-5 aivo-workspace-enter my-auto">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <AivoLogo size={42} wordmarkSize="lg" />
          </div>
          <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
            Think Smarter. Explore Further.
          </p>
        </div>

        {/* Auth Mode Switcher */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/6"
          role="tablist"
          aria-label="Authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "register"}
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === "register"
                ? "bg-white dark:bg-[#1B2336] text-slate-950 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "login"}
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === "login"
                ? "bg-white dark:bg-[#1B2336] text-slate-950 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Sign In
          </button>
        </div>

        {notice && <AlertBanner tone="warning" message={notice} />}

        {error && (
          <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === "register" && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Display name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="Your name"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={160}
                placeholder="you@example.com"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={tab === "register" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
                placeholder={tab === "register" ? "At least 8 characters" : "Enter your password"}
                className="w-full h-11 pl-10 pr-10 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            variant="primary"
            type="submit"
            disabled={submitting}
            className="w-full h-11 justify-center"
          >
            <span>
              {submitting
                ? tab === "register"
                  ? "Creating private workspace..."
                  : "Signing in..."
                : tab === "register"
                  ? "Create Private Account"
                  : "Sign In to Workspace"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="pt-2 border-t border-slate-200 dark:border-white/8 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          <ShieldCheck className="h-4 w-4 text-[#4F6EF7] shrink-0 mt-0.5" />
          <span>
            Your conversations, preferences, and uploaded documents are private and accessible only while signed in to your account.
          </span>
        </div>
      </div>
    </div>
  );
}
