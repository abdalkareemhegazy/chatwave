import { cn } from "../../lib/utils";

/** What you type into: an outline that thickens in green (or red, with aria-invalid) while you do. */
export const fieldStyles = cn(
  "rounded-control border border-control bg-surface text-fg outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-fg-subtle",
  "hover:border-fg-subtle focus:border-primary focus:ring-1 focus:ring-primary",
  "aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:ring-danger",
  "disabled:cursor-not-allowed disabled:opacity-60",
);
