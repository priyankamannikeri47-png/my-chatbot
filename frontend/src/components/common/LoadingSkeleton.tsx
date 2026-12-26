interface LoadingSkeletonProps {
  variant?: "lines" | "list" | "cards" | "panel";
  count?: number;
  className?: string;
}

export function LoadingSkeleton({
  variant = "lines",
  count = 3,
  className = "",
}: LoadingSkeletonProps) {
  if (variant === "cards") {
    return (
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${className}`} aria-busy="true">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl p-5 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 space-y-3"
          >
            <div className="h-4 w-2/5 rounded-lg aivo-shimmer" />
            <div className="h-3.5 w-full rounded-lg aivo-shimmer" />
            <div className="h-3.5 w-4/5 rounded-lg aivo-shimmer" />
            <div className="pt-2 flex items-center gap-3">
              <div className="h-3 w-16 rounded-md aivo-shimmer" />
              <div className="h-3 w-20 rounded-md aivo-shimmer" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div className={`space-y-3 ${className}`} aria-busy="true">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl p-4 sm:px-5 bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 flex items-center justify-between gap-4"
          >
            <div className="flex-1 min-w-0 space-y-2">
              <div className="h-4 w-1/2 rounded-lg aivo-shimmer" />
              <div className="h-3 w-3/4 rounded-lg aivo-shimmer" />
            </div>
            <div className="h-8 w-20 rounded-lg aivo-shimmer shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div className={`space-y-4 ${className}`} aria-busy="true">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-white/8 p-5 space-y-3"
          >
            <div className="h-4 w-1/3 rounded-lg aivo-shimmer" />
            <div className="h-3.5 w-full rounded-lg aivo-shimmer" />
            <div className="h-3.5 w-2/3 rounded-lg aivo-shimmer" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`} aria-busy="true">
      <div className="h-4 w-2/3 rounded-lg aivo-shimmer" />
      <div className="h-3.5 w-full rounded-lg aivo-shimmer" />
      <div className="h-3.5 w-5/6 rounded-lg aivo-shimmer" />
      {count > 3 && <div className="h-3.5 w-3/5 rounded-lg aivo-shimmer" />}
    </div>
  );
}

export function AivoTypingWave({ label = "Thinking..." }: { label?: string }) {
  const heights = [0.55, 0.9, 1, 0.75, 0.5];
  return (
    <div
      className="inline-flex items-center gap-2.5 py-2 text-sm text-slate-500 dark:text-slate-400"
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-1 h-4" aria-hidden="true">
        {heights.map((scale, idx) => (
          <span
            key={idx}
            style={{
              height: `${Math.round(scale * 14)}px`,
              animationDelay: `${idx * 110}ms`,
            }}
            className="w-1 rounded-full bg-gradient-to-t from-[#4F6EF7] to-sky-400 aivo-typing-bar"
          />
        ))}
      </span>
      <span className="text-xs sm:text-sm font-medium">{label}</span>
    </div>
  );
}
