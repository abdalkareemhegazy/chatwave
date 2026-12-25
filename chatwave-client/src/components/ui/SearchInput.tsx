import type { ComponentProps } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";

interface SearchInputProps extends Omit<ComponentProps<"input">, "onChange" | "value"> {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name; also used as the placeholder unless one is given. */
  label: string;
}

export function SearchInput({ value, onChange, label, className, placeholder, ...props }: SearchInputProps) {
  const { t } = useTranslation();
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.stopPropagation();
            onChange("");
          }
        }}
        aria-label={label}
        placeholder={placeholder ?? label}
        autoComplete="off"
        spellCheck={false}
        className={cn(
          "h-10 w-full rounded-full bg-surface-2 ps-10 pe-10 text-base text-fg placeholder:text-fg-subtle md:text-[0.9375rem]",
          "outline-none transition-[background-color,box-shadow] duration-150 hover:bg-surface-3/70 focus:bg-surface focus:ring-2 focus:ring-primary",
          "[&::-webkit-search-cancel-button]:hidden",
          className,
        )}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("common.clearSearch")}
          className="absolute end-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-fg-subtle outline-none hover:bg-fg/8 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
