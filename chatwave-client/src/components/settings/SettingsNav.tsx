import { Link, NavLink } from "react-router-dom";
import { ArrowLeft, LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSignOut } from "../../hooks/useSession";
import { signInIdentifier } from "../../lib/account";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import { Avatar } from "../ui/Avatar";
import { OneLine } from "../ui/OneLine";
import { settingsCategories } from "./settingsCategories";

const row =
  "flex w-full items-center gap-4 rounded-card px-4 text-start outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** The list of settings categories. Takes the chat list's place while Settings is open. */
export function SettingsNav({ className }: { className?: string }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const signOut = useSignOut();

  return (
    <aside aria-label={t("settings.title")} className={cn("min-h-0 flex-col", className)}>
      <header className="flex h-16 shrink-0 items-center gap-1.5 px-2 md:px-5">
        {/* Phones have no rail, so this is the way back to the chats. */}
        <Link
          to="/chat"
          aria-label={t("chat.thread.backToChats")}
          className="grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors duration-150 hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-bold">{t("settings.title")}</h1>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <Link to="/settings/profile" className={cn(row, "py-3 hover:bg-surface-2")}>
          <Avatar name={user?.name} src={user?.avatar} size="xl" />
          <span className="min-w-0 flex-1">
            <OneLine className="text-lg leading-snug font-medium">{user?.name}</OneLine>
            <OneLine className="text-sm text-fg-muted">{user?.status_text || signInIdentifier(user)}</OneLine>
            <span className="sr-only">. {t("settings.editProfile")}</span>
          </span>
        </Link>

        <nav aria-label={t("settings.categoriesLabel")} className="mt-2">
          <ul>
            {settingsCategories.map(({ id, icon: Icon }) => (
              <li key={id}>
                <NavLink to={`/settings/${id}`} className={({ isActive }) => cn(row, "py-3", isActive ? "bg-surface-3/80" : "hover:bg-surface-2")}>
                  <Icon className="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] leading-snug">{t(`settings.categories.${id}.title`)}</span>
                    <span className="block truncate text-[0.8125rem] text-fg-subtle">{t(`settings.categories.${id}.description`)}</span>
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <button type="button" onClick={() => void signOut()} className={cn(row, "mt-1 min-h-14 text-[0.9375rem] text-danger hover:bg-danger-soft")}>
          <LogOut className="size-5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
          {t("settings.signOut")}
        </button>
      </div>
    </aside>
  );
}
