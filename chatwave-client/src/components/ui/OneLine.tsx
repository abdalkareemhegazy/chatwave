import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

/**
 * Names and other people's words on one line. Too long, they're cut at their own end (an
 * English name in the Arabic app at its right), but they line up with the interface.
 * Emails and phone numbers pass `dir="ltr"`.
 */
export function OneLine({ children, className, dir = "auto" }: { children: ReactNode; className?: string; dir?: "auto" | "ltr" }) {
  return (
    <span className="flex">
      <span dir={dir} className={cn("truncate", className)}>
        {children}
      </span>
    </span>
  );
}
