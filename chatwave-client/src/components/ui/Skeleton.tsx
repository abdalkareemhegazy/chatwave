import type { CSSProperties } from "react";
import { cn } from "../../lib/utils";

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" style={style} className={cn("shimmer rounded-lg", className)} />;
}
