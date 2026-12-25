import { cn } from "../../lib/utils";

/**
 * The ChatWave mark: a speech bubble carrying a wave (public/favicon.svg is the same
 * drawing). `inverted` is for the green band: a white bubble with a green wave.
 */
export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <path
        d="M11 3h10a8 8 0 0 1 8 8v6a8 8 0 0 1-8 8h-6.1l-5.2 3.7a1 1 0 0 1-1.6-.8v-3.4A8 8 0 0 1 3 17v-6a8 8 0 0 1 8-8Z"
        className={inverted ? "fill-white" : "fill-primary"}
      />
      <path
        d="M9.25 14c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={inverted ? "stroke-band" : "stroke-primary-fg"}
      />
    </svg>
  );
}

/** The mark and the name. */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} dir="ltr">
      <LogoMark inverted={inverted} />
      <span className={cn("text-lg font-bold", inverted ? "text-white" : "text-fg")}>ChatWave</span>
    </span>
  );
}
