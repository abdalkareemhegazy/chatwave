import { Link } from "react-router-dom";
import { LayoutDashboard, MessagesSquare, Settings, Star, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn, formatNumber } from "../../lib/utils";
import { selectCanAccessAdmin, useAuthStore } from "../../stores/authStore";
import { LanguageToggle } from "../ui/LanguageToggle";
import { LogoMark } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";
import { UserMenu } from "./UserMenu";

const quiet = "bg-transparent shadow-none ring-0 backdrop-blur-none hover:bg-fg/7";

/**
 * The narrow rail at the start edge on tablets and wider: where you are (chats, settings,
 * the admin dashboard), language and theme, and your account. Phones use the account menu
 * in the chat list instead.
 */
export function NavRail({ active, unread, onStarred, className }: { active: "chats" | "settings"; unread: number; onStarred: () => void; className?: string }) {
  const { t } = useTranslation();
  const canAdmin = useAuthStore(selectCanAccessAdmin);

  return (
    <nav aria-label={t("common.appName")} className={cn("panel w-[4.5rem] shrink-0 flex-col items-center gap-1.5 rounded-panel py-4", className)}>
      <Link
        to="/chat"
        aria-label={t("common.appName")}
        className="mb-3 rounded-xl outline-none transition-transform duration-300 ease-(--ease-spring) hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <LogoMark className="size-9 drop-shadow-[0_8px_14px_rgb(106_68_245/0.4)]" />
      </Link>

      <RailLink to="/chat" icon={MessagesSquare} label={t("chat.list.nav")} active={active === "chats"} badge={unread} />
      <button
        type="button"
        onClick={onStarred}
        aria-label={t("chat.starred.title")}
        title={t("chat.starred.title")}
        className="grid size-11 place-items-center rounded-2xl text-fg-muted outline-none transition-[background-color,color,transform] duration-200 hover:bg-fg/7 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring active:scale-90"
      >
        <Star className="size-5" aria-hidden="true" />
      </button>
      <RailLink to="/settings" icon={Settings} label={t("settings.title")} active={active === "settings"} />
      {canAdmin && <RailLink to="/admin" icon={LayoutDashboard} label={t("chat.menu.admin")} />}

      <div className="mt-auto flex flex-col items-center gap-1.5">
        <LanguageToggle compact className={cn("size-11 justify-center rounded-2xl px-0 [&_span]:text-[0.8125rem] [&_svg]:hidden", quiet)} />
        <ThemeToggle className={cn("size-11 rounded-2xl", quiet)} />
        <span className="mt-2 flex">
          <UserMenu size="md" side="top" align="start" />
        </span>
      </div>
    </nav>
  );
}

function RailLink({
  to,
  icon: Icon,
  label,
  active = false,
  badge = 0,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  active?: boolean;
  badge?: number;
}) {
  const { t } = useTranslation();

  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative grid size-11 place-items-center rounded-2xl outline-none transition-[background-color,color,box-shadow,transform] duration-200 focus-visible:ring-2 focus-visible:ring-ring active:scale-90",
        active ? "bg-action text-white shadow-glow" : "text-fg-muted hover:bg-fg/7 hover:text-fg",
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      {badge > 0 && (
        <span className="absolute -end-1 -top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-danger-solid px-1 text-[0.625rem] leading-none font-bold text-white ring-2 ring-surface">
          {badge > 99 ? `${formatNumber(99)}+` : formatNumber(badge)}
          <span className="sr-only"> {t("chat.item.unread")}</span>
        </span>
      )}
    </Link>
  );
}
