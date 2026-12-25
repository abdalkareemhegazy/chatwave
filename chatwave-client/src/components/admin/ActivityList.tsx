import type { ReactElement } from "react";
import type { TFunction } from "i18next";
import { Trans, useTranslation } from "react-i18next";
import { Ban, History, KeyRound, LogOut, RotateCcw, ShieldCheck, ShieldOff, type LucideIcon } from "lucide-react";
import { formatLocale } from "../../i18n";
import { useNow } from "../../hooks/useNow";
import { loggedRoleName, permissionLabel } from "../../lib/roles";
import { cn, formatMoment } from "../../lib/utils";
import type { AdminActionEntry } from "../../types/admin";
import { TextLink } from "../ui/TextLink";

type SentenceKey =
  | "suspended"
  | "restored"
  | "roleChanged"
  | "signedOut"
  | "roleCreated"
  | "roleUpdated"
  | "roleDeleted"
  | "other";

interface Described {
  icon: LucideIcon;
  sentence: SentenceKey;
  details: string[];
}

const list = (items: string[]) => new Intl.ListFormat(formatLocale(), { type: "conjunction" }).format(items);

function describe(entry: AdminActionEntry, t: TFunction): Described {
  const { details } = entry;
  switch (entry.action) {
    case "user.suspended":
      return { icon: Ban, sentence: "suspended", details: details.reason ? [details.reason] : [] };
    case "user.restored":
      return { icon: RotateCcw, sentence: "restored", details: [] };
    case "user.role_changed": {
      const toAdmin = details.to_key === "admin" || details.to === "admin";
      const from = loggedRoleName(details.from, details.from_key);
      const to = loggedRoleName(details.to, details.to_key);
      return {
        icon: toAdmin ? ShieldCheck : ShieldOff,
        sentence: "roleChanged",
        // "Member → Admin" (the arrow points the way the language reads).
        details: from && to ? [`${from} ${document.dir === "rtl" ? "←" : "→"} ${to}`] : [],
      };
    }
    case "user.signed_out":
      return {
        icon: LogOut,
        sentence: "signedOut",
        details: details.devices !== undefined ? [t("admin.activity.devices", { count: details.devices })] : [],
      };
    case "role.created":
    case "role.updated":
    case "role.deleted": {
      const extra: string[] = [];
      if (details.added?.length) extra.push(t("admin.activity.added", { list: list(details.added.map(permissionLabel)) }));
      if (details.removed?.length) extra.push(t("admin.activity.removed", { list: list(details.removed.map(permissionLabel)) }));
      if (details.moved) extra.push(t("admin.activity.moved", { count: details.moved }));
      const sentence = entry.action === "role.created" ? "roleCreated" : entry.action === "role.updated" ? "roleUpdated" : "roleDeleted";
      return { icon: KeyRound, sentence, details: extra };
    }
    default:
      return { icon: History, sentence: "other", details: [] };
  }
}

/** The admin audit log as sentences: "Ada suspended Sam · Sending spam · 2 hours ago". */
export function ActivityList({ entries, empty }: { entries: AdminActionEntry[]; empty?: string }) {
  const { t } = useTranslation();
  const now = useNow(60_000);

  if (entries.length === 0) {
    return <p className="text-sm text-fg-subtle">{empty ?? t("admin.activity.empty")}</p>;
  }

  return (
    <ol className="divide-y divide-line">
      {entries.map((entry) => {
        const { icon: Icon, sentence, details } = describe(entry, t);
        const target: ReactElement = entry.target ? <TextLink to={`/admin/people/${entry.target.id}`} /> : <span className="font-medium" />;

        return (
          <li key={entry.id} className="flex items-start gap-3.5 py-3 first:pt-0 last:pb-0">
            <Icon className={cn("mt-0.5 size-[1.125rem] shrink-0", entry.action === "user.suspended" ? "text-danger" : "text-fg-subtle")} aria-hidden="true" />
            {/* When it happened: at the end of the line, or under it on phones. */}
            <div className="min-w-0 flex-1 text-[0.9375rem] sm:flex sm:gap-5">
              <div className="min-w-0 flex-1">
                <p>
                  <Trans
                    i18nKey={`admin.activity.${sentence}`}
                    values={{
                      admin: entry.admin?.name ?? t("admin.activity.formerAdmin"),
                      target: entry.target?.name ?? t("admin.activity.deletedAccount"),
                      role: loggedRoleName(entry.details.role, entry.details.role_key),
                      action: entry.action,
                    }}
                    components={{ admin: <span className="font-medium" />, target, role: <span className="font-medium" /> }}
                  />
                </p>
                {details.map((detail) => (
                  <p key={detail} className="mt-0.5 text-sm leading-relaxed text-fg-muted">
                    <bdi>{detail}</bdi>
                  </p>
                ))}
              </div>
              <time dateTime={entry.created_at} className="mt-0.5 block shrink-0 text-[0.8125rem] text-fg-subtle">
                {formatMoment(entry.created_at, now, "plain")}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
