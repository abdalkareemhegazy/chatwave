import { useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { ContactMethod } from "./contact";

const options = ["email", "phone"] as const;

/**
 * Email address or phone number, as two tabs over the form. A radio group for assistive
 * tech: one tab stop, and the arrow keys switch between the two.
 */
export function MethodSwitch({
  value,
  onChange,
  label,
  className,
}: {
  value: ContactMethod;
  /** "keyboard" when chosen with the arrow keys: focus should stay on the switch. */
  onChange: (method: ContactMethod, source: "pointer" | "keyboard") => void;
  label: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const refs = useRef<Partial<Record<ContactMethod, HTMLButtonElement | null>>>({});

  const onKeyDown = (event: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const next: ContactMethod = value === "email" ? "phone" : "email";
    onChange(next, "keyboard");
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("relative grid grid-cols-2 border-b border-line", className)}
    >
      {/* The line under the chosen one. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute start-0 -bottom-px h-0.5 w-1/2 bg-primary transition-transform duration-200 ease-out",
          value === "phone" && "translate-x-full rtl:-translate-x-full",
        )}
      />
      {options.map((option) => (
        <button
          key={option}
          ref={(element) => {
            refs.current[option] = element;
          }}
          type="button"
          role="radio"
          aria-checked={value === option}
          tabIndex={value === option ? 0 : -1}
          onClick={() => value !== option && onChange(option, "pointer")}
          className={cn(
            "h-11 rounded-t-lg text-[0.9375rem] font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            value === option ? "text-primary" : "text-fg-muted hover:bg-fg/4 hover:text-fg",
          )}
        >
          {t(`auth.methods.${option}`)}
        </button>
      ))}
    </div>
  );
}
