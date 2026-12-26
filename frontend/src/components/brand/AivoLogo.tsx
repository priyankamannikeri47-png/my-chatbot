interface AivoLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Custom geometric AIVO AI brand mark:
 * An architectural prism A-frame housing a luminous orbital aperture.
 */
export function AivoLogo({
  size = 28,
  showWordmark = true,
  wordmarkSize = "md",
  className = "",
}: AivoLogoProps) {
  const wordmarkClasses =
    wordmarkSize === "lg"
      ? "text-2xl tracking-[-0.025em]"
      : wordmarkSize === "sm"
        ? "text-[15px] tracking-[-0.015em]"
        : "text-[17px] tracking-[-0.02em]";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="aivoPrismGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6D8BFF" />
            <stop offset="100%" stopColor="#3B5BDB" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="10"
          className="fill-[#0F1522] dark:fill-[#141A29] stroke-[#4F6EF7]/30"
          strokeWidth="1.2"
        />
        <path
          d="M20 7.5L31.5 31H25.7L20 18.6L14.3 31H8.5L20 7.5Z"
          fill="url(#aivoPrismGrad)"
        />
        <path
          d="M20 22.2L23.2 28.8H16.8L20 22.2Z"
          className="fill-white"
        />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 ${wordmarkClasses}`}
        >
          AIVO <span className="text-[#3B5BDB] dark:text-[#6D8BFF] font-medium">AI</span>
        </span>
      )}
    </span>
  );
}
