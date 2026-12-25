import { Link } from "react-router-dom";
import { ArrowLeft, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SettingsCategory } from "./settingsCategories";

/** One settings category as its own page, next to the settings menu. */
export function SettingsPage({ category: { id, page: Page } }: { category: SettingsCategory }) {
  const { t } = useTranslation();

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-1.5 border-b border-line bg-surface px-2 md:px-6">
        <Link
          to="/settings"
          aria-label={t("settings.backToSettings")}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors duration-150 hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <h1 className="truncate text-lg font-semibold">{t(`settings.categories.${id}.title`)}</h1>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-canvas">
        <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-4 md:px-6 md:py-6">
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
    <div className="flex flex-1 flex-col items-center justify-center bg-canvas p-8 text-center">
      <Settings className="size-12 text-fg-subtle" strokeWidth={1.25} aria-hidden="true" />
      <h2 className="mt-5 text-2xl font-semibold">{t("settings.title")}</h2>
      <p className="mt-2 max-w-sm leading-relaxed text-pretty text-fg-muted">{t("settings.homeBody")}</p>
    </div>
  );
}
