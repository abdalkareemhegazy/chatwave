import { useId, type ComponentProps, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "../../lib/utils";
import { fieldStyles } from "./fieldStyles";

export interface TextFieldProps extends ComponentProps<"input"> {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Shown at the end of the label row, e.g. a "Forgot password?" link. */
  labelAction?: ReactNode;
  /** Rendered inside the input, at the end (e.g. a show/hide button). */
  trailing?: ReactNode;
  /**
   * Keeps the box left to right in Arabic too (email addresses). Otherwise what's typed
   * runs in its own direction, lined up with the interface.
   */
  dir?: "ltr";
}

export function TextField({
  label,
  error,
  hint,
  labelAction,
  trailing,
  id,
  className,
  dir,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative" dir={dir}>
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            fieldStyles,
            "h-12 w-full px-3.5 text-base",
            !dir && "[unicode-bidi:plaintext] ltr:text-left rtl:text-right",
            trailing && "pe-12",
            className,
          )}
          {...props}
        />
        {trailing && <div className="absolute end-1.5 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-[0.8125rem] font-medium text-danger">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <div id={hintId} className="text-[0.8125rem] text-fg-subtle">
            {hint}
          </div>
        )
      )}
    </div>
  );
}
