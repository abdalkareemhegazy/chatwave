import { Ban, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { roleName } from "../../lib/roles";
import type { AdminUser } from "../../types/admin";

const line = "inline-flex items-center gap-1.5 whitespace-nowrap";

/** The person's role; roles that open this dashboard get the shield. */
export function PersonRole({ role, adminAccess }: { role: AdminUser["role"]; adminAccess: boolean }) {
  return (
    <span className={line}>
      <bdi>{roleName(role)}</bdi>
      {adminAccess && <ShieldCheck className="size-4 text-fg-subtle" aria-hidden="true" />}
    </span>
  );
}

/** Suspended, online now, or active: the first two with a mark as well as a color. */
export function PersonStatus({ user }: { user: Pick<AdminUser, "suspended_at" | "is_online"> }) {
  const { t } = useTranslation();
  if (user.suspended_at) {
    return (
      <span className={`${line} text-danger`}>
        <Ban className="size-3.5" aria-hidden="true" />
        {t("admin.status.suspended")}
      </span>
    );
  }
  if (user.is_online) {
    return (
      <span className={`${line} text-success`}>
        <span className="size-2 rounded-full bg-online" aria-hidden="true" />
        {t("admin.status.online")}
      </span>
    );
  }
  return <span className="text-fg-muted">{t("admin.status.active")}</span>;
}
