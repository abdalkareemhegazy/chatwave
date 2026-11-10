import type { ReactNode } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "../../lib/utils";

export function Alert({
  tone = "error",
  children,
  className,
}: {
  tone?: "error" | "success";
  children: ReactNode;
  className?: string;
}) {
  const Icon = tone === "error" ? CircleAlert : CircleCheck;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex animate-pop items-start gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-inset",
        tone === "error" ? "bg-danger-soft text-danger ring-danger/20" : "bg-success-soft text-success ring-success/20",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="font-medium">{children}</div>
    </div>
  );
}
