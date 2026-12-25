import { useId, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { cn } from "../../lib/utils";
import { Switch } from "./Switch";

/** Something to turn on or off, with what it does under its name. */
export function SwitchRow({
  label,
  hint,
  locked,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  /** Why it can't be changed, when it can't. */
  locked?: string | false;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <label htmlFor={id} className="text-[0.9375rem]">
          {label}
        </label>
        <div id={`${id}-hint`}>
          {hint && <p className="mt-0.5 text-sm leading-relaxed text-fg-muted">{hint}</p>}
          {locked && <LockedNote className="mt-1.5">{locked}</LockedNote>}
        </div>
      </div>
      <Switch id={id} checked={checked} disabled={disabled || Boolean(locked)} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
    </div>
  );
}

/** What this person's role doesn't include, and who can change that. */
export function LockedNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-start gap-1.5 text-sm text-warning", className)}>
      <LockKeyhole className="mt-[0.1875rem] size-3.5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}
