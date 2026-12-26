import { AlertCircle, AlertTriangle, Info, X } from "lucide-react";
import type { ReactNode } from "react";

interface AlertBannerProps {
  tone?: "error" | "warning" | "info";
  title?: string;
  message: string;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

export function AlertBanner({
  tone = "error",
  title,
  message,
  action,
  onDismiss,
  className = "",
}: AlertBannerProps) {
  const styles =
    tone === "error"
      ? "bg-red-50/90 dark:bg-red-950/35 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-200"
      : tone === "warning"
        ? "bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200"
        : "bg-sky-50/90 dark:bg-sky-950/25 border-sky-200 dark:border-sky-500/25 text-sky-900 dark:text-sky-200";

  const Icon = tone === "error" ? AlertCircle : tone === "warning" ? AlertTriangle : Info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl px-4 py-3 border flex items-start justify-between gap-3 text-xs sm:text-sm leading-relaxed aivo-enter ${styles} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Icon className="h-4 w-4 mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1 space-y-0.5 aivo-break-anywhere">
          {title && <div className="font-semibold">{title}</div>}
          <p className="opacity-95">{message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="h-8 w-8 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
