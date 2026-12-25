import { cn } from "../../lib/utils";

/** A row of choices where one is on (date range, status filter). */
export const segmentedRoot = "inline-flex flex-wrap gap-1.5";

export function segmentedItem(active: boolean) {
  return cn(
    "rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
    active ? "bg-primary-soft text-primary-soft-fg" : "bg-fg/5 text-fg-muted hover:bg-fg/8 hover:text-fg",
  );
}
