import { useId } from "react";
import { cn } from "../../lib/utils";

/** The ChatWave mark: a speech bubble carrying a wave (public/favicon.svg is the same drawing). */
export function LogoMark({ className }: { className?: string }) {
  const gradientId = `cw-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <defs>
        <linearGradient id={gradientId} x1="4" y1="3" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9b7bff" />
          <stop offset="0.5" stopColor="#6a44f5" />
          <stop offset="1" stopColor="#22b8e6" />
        </linearGradient>
      </defs>
      <path
        d="M11 3h10a8 8 0 0 1 8 8v6a8 8 0 0 1-8 8h-6.1l-5.2 3.7a1 1 0 0 1-1.6-.8v-3.4A8 8 0 0 1 3 17v-6a8 8 0 0 1 8-8Z"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M9.25 14c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0"
        stroke="#fff"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The mark and the name. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} dir="ltr">
      <LogoMark className="drop-shadow-[0_6px_12px_rgb(106_68_245/0.35)]" />
      <span className="font-display text-[1.2rem] font-extrabold tracking-[-0.035em] text-fg">
        Chat<span className="text-primary">Wave</span>
      </span>
    </span>
  );
}
