import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { UserProfile } from "../../types/index.ts";
import { AlertBanner } from "../common/AlertBanner.tsx";
import { Button } from "../common/Button.tsx";

interface ProfileViewProps {
  profile: UserProfile;
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<void> | void;
  onOpenAccountSettings?: () => void;
  totalConversations: number;
  pinnedConversations: number;
}

const ACCENT_OPTIONS = [
  "#4F6EF7",
  "#0EA5E9",
  "#14B8A6",
  "#6366F1",
  "#8B5CF6",
  "#334155",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileView({
  profile,
  onUpdateProfile,
  onOpenAccountSettings,
  totalConversations,
  pinnedConversations,
}: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const [bio, setBio] = useState(profile.bio);
  const [accentColor, setAccentColor] = useState(profile.accentColor);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(profile.name);
    setRole(profile.role);
    setBio(profile.bio);
    setAccentColor(profile.accentColor);
  }, [profile.name, profile.role, profile.bio, profile.accentColor]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onUpdateProfile({
        name: name.trim() || "AIVO Explorer",
        role: role.trim(),
        bio: bio.trim(),
        accentColor,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto aivo-scroll px-4 md:px-8 py-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            User Profile
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Manage your private display details shown across your AIVO AI workspace.
          </p>
        </div>

        {/* Profile Summary Card */}
        <div className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div
              style={{ backgroundColor: accentColor }}
              className="h-16 w-16 rounded-2xl text-white font-display text-xl font-semibold flex items-center justify-center shrink-0 transition-colors"
            >
              {getInitials(name)}
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {name.trim() || "AIVO Explorer"}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {role || "Workspace Member"}
              </p>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                {totalConversations} conversations · {pinnedConversations} pinned
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_OPTIONS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setAccentColor(hex)}
                aria-label={`Select avatar color ${hex}`}
                style={{ backgroundColor: hex }}
                className={`h-9 w-9 sm:h-7 sm:w-7 rounded-full transition-transform cursor-pointer ${
                  accentColor === hex
                    ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#121722] scale-110"
                    : "hover:scale-105"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Edit Form */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-6 space-y-4"
        >
          {error && (
            <AlertBanner tone="error" message={error} onDismiss={() => setError(null)} />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Display name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Role
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                maxLength={60}
                className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Account email
              </label>
              {onOpenAccountSettings && (
                <button
                  type="button"
                  onClick={onOpenAccountSettings}
                  className="min-h-[36px] sm:min-h-0 inline-flex items-center text-xs font-medium text-[#3B5BDB] dark:text-[#8BA4FF] hover:underline cursor-pointer"
                >
                  Change in Account Settings
                </button>
              )}
            </div>
            <input
              type="email"
              value={profile.email}
              readOnly
              className="w-full h-10 px-3.5 rounded-lg text-sm bg-slate-100/80 dark:bg-[#0B0E14]/60 border border-slate-200 dark:border-white/8 text-slate-500 dark:text-slate-400 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={280}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F6EF7] resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Saved to your private account
              </span>
            )}
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
