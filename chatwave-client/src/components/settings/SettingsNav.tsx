import { Link, NavLink } from "react-router-dom";
import { ArrowLeft, ChevronRight, LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSignOut } from "../../hooks/useSession";
import { signInIdentifier } from "../../lib/account";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import { Avatar } from "../ui/Avatar";
import { settingsCategories } from "./settingsCategories";

const row =
  "relative flex w-full items-center gap-3.5 rounded-[1.25rem] px-3 py-2.5 text-start outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring";
const tile = "grid size-10 shrink-0 place-items-center rounded-[0.875rem]";

/** The list of settings categories. Takes the chat list's place while Settings is open. */
export function SettingsNav({ className }: { className?: string }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const signOut = useSignOut();

  return (
    <aside aria-label={t("settings.title")} className={cn("min-h-0 flex-col", className)}>
      <header className="flex h-[4.5rem] shrink-0 items-center gap-1 px-2 md:px-5">
        {/* Phones have no rail, so this is the way back to the chats. */}
        <Link
          to="/chat"
          aria-label={t("chat.thread.backToChats")}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors hover:bg-fg/7 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <h1 className="font-display text-[1.625rem] font-extrabold tracking-[-0.035em]">{t("settings.title")}</h1>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        {/* You, on a card in the action gradient. */}
        <Link
          to="/settings/profile"
          className="group bg-action relative flex items-center gap-3.5 overflow-hidden rounded-3xl p-4 text-white shadow-glow outline-none transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-glow-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <span
            aria-hidden="true"
            className="absolute -end-10 -top-16 size-44 rounded-full bg-[radial-gradient(closest-side,rgb(34_211_238/0.5),transparent)]"
          />
          <Avatar name={user?.name} src={user?.avatar} size="xl" className="relative rounded-full ring-2 ring-white/45" />
          <span className="relative min-w-0 flex-1">
            <span dir="auto" className="block truncate font-display text-lg font-extrabold tracking-[-0.02em]">
              {user?.name}
            </span>
            <span dir="auto" className="block truncate text-sm text-white/80">
              {user?.status_text || signInIdentifier(user)}
            </span>
          </span>
          <ChevronRight
            className="relative size-5 shrink-0 text-white/80 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
          <span className="sr-only">. {t("settings.editProfile")}</span>
        </Link>

        <nav aria-label={t("settings.categoriesLabel")} className="mt-4">
          <ul className="space-y-1">
            {settingsCategories.map(({ id, icon: Icon, tint }) => (
              <li key={id}>
                <NavLink
                  to={`/settings/${id}`}
                  className={({ isActive }) =>
                    cn(row, isActive ? "bg-primary-soft shadow-[inset_0_0_0_1px_rgb(106_68_245/0.14)]" : "hover:bg-fg/5")
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span aria-hidden="true" className="bg-action absolute start-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-e-full" />
                      )}
                      <span className={cn(tile, "bg-linear-to-br text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28)]", tint)}>
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.9375rem] font-semibold text-fg">{t(`settings.categories.${id}.title`)}</span>
                        <span className="block truncate text-[0.8125rem] text-fg-muted">
                          {t(`settings.categories.${id}.description`)}
                        </span>
                      </span>
                      {/* On phones each row opens a new screen. */}
                      <ChevronRight className="size-4 shrink-0 text-fg-subtle md:hidden rtl:rotate-180" aria-hidden="true" />
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-3 border-t border-line/70 pt-3">
          <button type="button" onClick={() => void signOut()} className={cn(row, "text-danger hover:bg-danger-soft")}>
            <span className={cn(tile, "bg-danger-soft")}>
              <LogOut className="size-5 rtl:-scale-x-100" aria-hidden="true" />
            </span>
            <span className="text-[0.9375rem] font-semibold">{t("settings.signOut")}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
