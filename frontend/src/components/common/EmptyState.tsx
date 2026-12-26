import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "py-8 px-4" : "py-12 px-6"
      }`}
    >
      <div className="relative h-12 w-12 rounded-2xl bg-gradient-to-br from-[#4F6EF7]/14 to-sky-500/12 dark:from-[#4F6EF7]/20 dark:to-sky-400/14 border border-[#4F6EF7]/25 flex items-center justify-center text-[#3B5BDB] dark:text-[#8BA4FF] mb-4">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 text-balance">
        {title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400 max-w-sm">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
