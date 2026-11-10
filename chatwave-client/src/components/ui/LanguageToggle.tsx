import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLanguage } from "../../hooks/useLanguage";
import { LANGUAGES } from "../../i18n/languages";
import { cn } from "../../lib/utils";

/**
 * Switches between English and العربية (shows the language you'd switch to). `compact`
 * shows a short label ("EN" or "ع") for tight spaces like a phone's top bar or the side rail.
 */
export function LanguageToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const next = language === "ar" ? "en" : "ar";

  return (
    <button
      type="button"
      onClick={() => void changeLanguage(next)}
      aria-label={t("language.switchTo")}
      title={LANGUAGES[next].name}
      lang={next}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full bg-surface/70 px-4 text-sm font-semibold text-fg-muted shadow-soft ring-1 ring-line backdrop-blur-md transition-[background-color,color,transform] duration-200 outline-none hover:bg-surface hover:text-fg focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden="true" />
      {compact ? <span className="text-[0.6875rem] leading-none font-bold">{next === "ar" ? "ع" : "EN"}</span> : LANGUAGES[next].name}
    </button>
  );
}
