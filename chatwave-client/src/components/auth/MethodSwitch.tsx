import { useRef, type KeyboardEvent } from "react";
import { Mail, Smartphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { ContactMethod } from "./contact";

const options = [
  { value: "email", icon: Mail },
  { value: "phone", icon: Smartphone },
] as const;

/**
 * A segmented control: email address or phone number. A radio group for assistive tech:
 * one tab stop, and the arrow keys switch between the two.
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
      className={cn("relative grid grid-cols-2 rounded-full bg-fg/6 p-1 shadow-[inset_0_1px_2px_rgb(0_0_0/0.06)]", className)}
    >
      {/* The pill that slides under the chosen method. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-1 start-1 w-[calc(50%-0.25rem)] rounded-full bg-surface shadow-[0_1px_2px_rgb(20_18_43/0.1),0_6px_16px_-6px_rgb(74_52_180/0.35)] ring-1 ring-line",
          "transition-transform duration-500 ease-(--ease-out-expo) motion-reduce:transition-none",
          value === "phone" && "translate-x-full rtl:-translate-x-full",
        )}
      />
      {options.map(({ value: option, icon: Icon }) => (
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
            "relative z-10 flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === option ? "text-fg" : "text-fg-muted hover:text-fg",
          )}
        >
          <Icon className={cn("size-4 transition-colors duration-300", value === option && "text-primary")} aria-hidden="true" />
          {t(`auth.methods.${option}`)}
        </button>
      ))}
    </div>
  );
}
