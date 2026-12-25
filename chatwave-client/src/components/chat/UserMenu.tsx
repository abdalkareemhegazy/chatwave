import { DropdownMenu } from "radix-ui";
import { useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Settings, Star, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { signInIdentifier } from "../../lib/account";
import { selectCanAccessAdmin, useAuthStore } from "../../stores/authStore";
import { useSignOut } from "../../hooks/useSession";
import { cn } from "../../lib/utils";
import { Avatar } from "../ui/Avatar";
import { menuContent, menuItem, menuItemDanger, menuSeparator } from "../ui/menuStyles";

interface UserMenuProps {
  /** The size of your photo, which opens the menu. */
  size?: "sm" | "md";
  side?: "top" | "bottom";
  align?: "start" | "end";
  /** Phones reach starred messages from here. */
  onStarred?: () => void;
}

export function UserMenu({ size = "sm", side = "bottom", align = "end", onStarred }: UserMenuProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const canAdmin = useAuthStore(selectCanAccessAdmin);
  const navigate = useNavigate();
  const signOut = useSignOut();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={t("chat.menu.label")}
        className="rounded-full outline-none transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface data-[state=open]:ring-2 data-[state=open]:ring-primary/60 data-[state=open]:ring-offset-2 data-[state=open]:ring-offset-surface"
      >
        <Avatar name={user?.name} src={user?.avatar} size={size} />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content side={side} align={align} sideOffset={10} collisionPadding={12} className={cn(menuContent, "w-68")}>
          <div className="flex items-center gap-3 rounded-xl bg-fg/4 px-3 py-3">
            <Avatar name={user?.name} src={user?.avatar} size="lg" />
            <div className="min-w-0">
              <p dir="auto" className="truncate text-[0.9375rem] font-bold">
                {user?.name}
              </p>
              <p className="truncate text-xs text-fg-subtle">
                <span dir="ltr">{signInIdentifier(user)}</span>
              </p>
            </div>
          </div>

          <DropdownMenu.Separator className={menuSeparator} />
          <DropdownMenu.Item onSelect={() => navigate("/settings/profile")} className={menuItem}>
            <UserRound aria-hidden="true" />
            {t("chat.menu.profile")}
          </DropdownMenu.Item>
          {onStarred && (
            <DropdownMenu.Item onSelect={onStarred} className={menuItem}>
              <Star aria-hidden="true" />
              {t("chat.starred.title")}
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item onSelect={() => navigate("/settings")} className={menuItem}>
            <Settings aria-hidden="true" />
            {t("chat.menu.settings")}
          </DropdownMenu.Item>
          {canAdmin && (
            <DropdownMenu.Item onSelect={() => navigate("/admin")} className={menuItem}>
              <LayoutDashboard aria-hidden="true" />
              {t("chat.menu.admin")}
            </DropdownMenu.Item>
          )}

          <DropdownMenu.Separator className={menuSeparator} />
          <DropdownMenu.Item onSelect={() => void signOut()} className={cn(menuItem, menuItemDanger)}>
            <LogOut aria-hidden="true" className="rtl:-scale-x-100" />
            {t("chat.menu.signOut")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
