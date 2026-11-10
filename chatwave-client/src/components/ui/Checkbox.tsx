import type { ComponentProps, ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "../../lib/utils";

interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label: ReactNode;
}

export function Checkbox({ label, className, ...props }: CheckboxProps) {
  return (
    <label className={cn("group inline-flex cursor-pointer items-center gap-2.5 text-sm text-fg-muted", className)}>
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          type="checkbox"
          className={cn(
            "peer size-full cursor-pointer appearance-none rounded-[7px] border border-line-strong bg-surface shadow-soft transition-[background-color,border-color,box-shadow] duration-200",
            "checked:border-transparent checked:bg-action checked:bg-origin-border checked:shadow-glow group-hover:border-fg-subtle/60 checked:group-hover:border-transparent",
            "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
          )}
          {...props}
        />
        <Check
          aria-hidden="true"
          strokeWidth={3.25}
          className="pointer-events-none absolute size-3 scale-50 text-white opacity-0 transition duration-200 ease-(--ease-spring) peer-checked:scale-100 peer-checked:opacity-100"
        />
      </span>
      <span className="transition-colors select-none group-hover:text-fg">{label}</span>
    </label>
  );
}
