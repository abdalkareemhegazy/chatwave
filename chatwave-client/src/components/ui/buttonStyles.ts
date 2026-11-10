import { cn } from "../../lib/utils";

export type Variant = "primary" | "secondary" | "ghost" | "danger";
export type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  // The action gradient with a glow underneath; it lifts a little on hover.
  primary: "bg-action text-white shadow-glow hover:-translate-y-px hover:shadow-glow-lg hover:brightness-110",
  secondary: "border border-line-strong bg-surface text-fg shadow-soft hover:border-fg-subtle/50 hover:bg-surface-2",
  ghost: "text-fg-muted hover:bg-fg/6 hover:text-fg",
  danger: "bg-danger-solid text-white shadow-soft hover:-translate-y-px hover:brightness-110",
};

const sizes: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3.5 text-[0.8125rem]",
  md: "h-10 gap-2 px-5 text-sm",
  lg: "h-12 gap-2 px-6 text-[0.9375rem]",
};

/** Button styling, also usable on links (e.g. a router <Link>). */
export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex select-none items-center justify-center rounded-full font-semibold whitespace-nowrap",
    "transition-[background-color,border-color,color,box-shadow,transform,filter] duration-200 ease-out active:translate-y-0 active:scale-[0.98]",
    "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
    "disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",
    variants[variant],
    sizes[size],
    className,
  );
}
