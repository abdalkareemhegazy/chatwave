import { Link } from "react-router-dom";
import { ArrowLeft, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { SettingsCategory } from "./settingsCategories";

/** One settings category as its own page, next to the settings menu. */
export function SettingsPage({ category }: { category: SettingsCategory }) {
  const { t } = useTranslation();
  const { id, icon: Icon, tint, page: Page } = category;

  return (
    <>
      <header className="flex h-[4.5rem] shrink-0 items-center gap-3.5 border-b border-line/70 bg-surface/65 px-2 md:px-6 lg:px-8">
        <Link
          to="/settings"
          aria-label={t("settings.backToSettings")}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors hover:bg-fg/7 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <span
          className={cn(
            "hidden size-10 shrink-0 place-items-center rounded-[0.875rem] bg-linear-to-br text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28)] md:grid",
            tint,
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg leading-tight font-extrabold tracking-[-0.02em]">{t(`settings.categories.${id}.title`)}</h1>
          <p className="truncate text-[0.8125rem] text-fg-muted">{t(`settings.categories.${id}.description`)}</p>
        </div>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div className="stagger-rise mx-auto w-full max-w-2xl space-y-5 px-3 py-5 md:px-6 md:py-8">
          <Page />
        </div>
      </div>
    </>
  );
}

/** Wide screens, before a category is picked. */
export function SettingsHome() {
  const { t } = useTranslation();
  return (
    <div className="thread-wallpaper flex flex-1 flex-col items-center justify-center p-8 text-center">
      <div className="stagger-rise flex flex-col items-center">
        <span className="relative grid place-items-center">
          <span aria-hidden="true" className="absolute size-44 animate-glow-pulse rounded-full bg-primary/25 blur-3xl" />
          <span className="bg-action relative grid size-24 animate-float place-items-center rounded-[2rem] text-white shadow-glow-lg">
            <Settings className="size-11" strokeWidth={1.75} aria-hidden="true" />
          </span>
        </span>
        <h2 className="mt-9 font-display text-[2rem] leading-tight font-extrabold tracking-[-0.035em]">{t("settings.title")}</h2>
        <p className="mt-2.5 max-w-sm text-[0.9375rem] leading-relaxed text-fg-muted">{t("settings.homeBody")}</p>
      </div>
    </div>
  );
}
