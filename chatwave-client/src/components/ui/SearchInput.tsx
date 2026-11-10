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
    <div className="group relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle transition-colors group-focus-within:text-primary"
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
          "h-11 w-full rounded-full border border-transparent bg-fg/5 ps-10 pe-10 text-base text-fg placeholder:text-fg-subtle md:text-sm",
          "outline-none transition-[border-color,box-shadow,background-color] duration-200 hover:bg-fg/7 focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/15",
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
          className="absolute end-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-fg-subtle outline-none hover:bg-fg/8 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
