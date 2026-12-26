import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "icon";
  children: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 touch-manipulation transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6EF7]/70 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-[#4F6EF7] text-white hover:bg-[#3F5CE0] active:scale-[0.98] shadow-[0_6px_18px_-8px_rgba(79,110,247,0.65)]",
    secondary:
      "bg-white dark:bg-[#171E2C] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#1E2638] active:scale-[0.98]",
    ghost:
      "bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/8 hover:text-slate-900 dark:hover:text-white active:scale-[0.98]",
    danger:
      "bg-red-600 text-white hover:bg-red-700 active:scale-[0.98]",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "min-h-[40px] sm:min-h-0 sm:h-9 px-3.5 text-xs rounded-xl",
    md: "min-h-[44px] sm:min-h-0 sm:h-10 px-4 text-sm rounded-xl",
    icon: "h-10 w-10 sm:h-9 sm:w-9 rounded-xl",
  };

  return (
    <button
      type={type}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
