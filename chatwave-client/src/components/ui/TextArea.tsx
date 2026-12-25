import { useId, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { fieldStyles } from "./fieldStyles";

interface TextAreaProps extends Omit<ComponentProps<"textarea">, "dir" | "id"> {
  label: string;
  /** Only read out: when the dialog around it already says what it is. */
  hideLabel?: boolean;
  /** Says next to the label that it may stay empty. */
  optional?: boolean;
}

/** A box for a few lines. What's typed runs in its own direction, lined up with the interface. */
export function TextArea({ label, hideLabel = false, optional = false, className, ...props }: TextAreaProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "block text-sm font-medium"}>
        {label}
        {optional && <span className="font-normal text-fg-subtle"> {t("common.optional")}</span>}
      </label>
      <textarea
        id={id}
        className={cn(
          fieldStyles,
          "scrollbar-thin block w-full resize-none px-3.5 py-3 text-base leading-relaxed [unicode-bidi:plaintext] ltr:text-left rtl:text-right",
          className,
        )}
        {...props}
      />
    </div>
  );
}
