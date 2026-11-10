import { cn } from "../../lib/utils";

/** A row of pill choices where one is on (date range, status filter). */
export const segmentedRoot = "inline-flex rounded-full bg-surface p-1 shadow-soft ring-1 ring-line";

export function segmentedItem(active: boolean) {
  return cn(
    "rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap outline-none transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-ring",
    active ? "bg-action text-white shadow-glow" : "text-fg-muted hover:text-fg",
  );
}
