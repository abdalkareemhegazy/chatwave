import { Check } from "lucide-react";
import { cn } from "../../lib/utils";

/** The circle (or box) that fills in when something is chosen. The button around it says so too. */
export function CheckMark({ checked, square = false }: { checked: boolean; square?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-5 shrink-0 place-items-center transition-colors duration-150",
        square ? "rounded-[0.3125rem]" : "rounded-full",
        checked ? "bg-primary text-primary-fg" : "border-[1.5px] border-control",
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  );
}
