import { Link } from "react-router-dom";
import { LayoutDashboard, MessagesSquare, Settings, Star, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn, formatNumber } from "../../lib/utils";
import { selectCanAccessAdmin, useAuthStore } from "../../stores/authStore";
import { LanguageToggle } from "../ui/LanguageToggle";
import { LogoMark } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";
import { UserMenu } from "./UserMenu";

const item = "grid size-11 place-items-center rounded-card text-fg-muted outline-none transition-colors duration-150 hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring";

/**
 * The narrow rail at the start edge on tablets and wider: where you are (chats, settings,
 * the admin dashboard), language and theme, and your account. Phones use the account menu
 * in the chat list instead.
 */
export function NavRail({ active, unread, onStarred, className }: { active: "chats" | "settings" | "admin"; unread: number; onStarred: () => void; className?: string }) {
  const { t } = useTranslation();
  const canAdmin = useAuthStore(selectCanAccessAdmin);

  return (
    <nav aria-label={t("common.appName")} className={cn("w-16 shrink-0 flex-col items-center gap-1 border-e border-line bg-surface-2 py-3", className)}>
      <Link
        to="/chat"
        aria-label={t("common.appName")}
        className="mb-3 grid size-10 place-items-center rounded-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <LogoMark />
      </Link>

      <RailLink to="/chat" icon={MessagesSquare} label={t("chat.list.nav")} active={active === "chats"} badge={unread} />
      <button
        type="button"
        onClick={onStarred}
        aria-label={t("chat.starred.title")}
        title={t("chat.starred.title")}
        className={item}
      >
        <Star className="size-5" aria-hidden="true" />
      </button>
      <RailLink to="/settings" icon={Settings} label={t("settings.title")} active={active === "settings"} />
      {canAdmin && <RailLink to="/admin" icon={LayoutDashboard} label={t("chat.menu.admin")} active={active === "admin"} />}

      <div className="mt-auto flex flex-col items-center gap-1">
        <LanguageToggle compact className="size-11 justify-center rounded-card px-0 [&_span]:text-sm [&_svg]:hidden" />
        <ThemeToggle className="size-11 rounded-card" />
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
        item,
        "relative",
        active && "bg-primary-soft text-primary-soft-fg hover:bg-primary-soft hover:text-primary-soft-fg",
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      {badge > 0 && (
        <span className="absolute -end-0.5 -top-0.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-primary px-1 text-[0.6875rem] leading-none font-semibold text-primary-fg ring-2 ring-surface-2">
          {badge > 99 ? `${formatNumber(99)}+` : formatNumber(badge)}
          <span className="sr-only"> {t("chat.item.unread")}</span>
        </span>
      )}
    </Link>
  );
}
