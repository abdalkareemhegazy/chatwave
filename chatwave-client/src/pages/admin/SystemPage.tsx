import { CircleCheck, Info, OctagonAlert, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSystem } from "../../hooks/useAdmin";
import { cn } from "../../lib/utils";
import type { CheckStatus, SystemInfo } from "../../types/admin";
import { AdminCard, AdminPage, LoadFailed } from "../../components/admin/AdminPage";
import { formatBytes, formatCount } from "../../components/admin/charts/chartUtils";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";

// Status is always an icon and a word, never color alone.
const statusStyle: Record<CheckStatus, { icon: LucideIcon; ink: string }> = {
  ok: { icon: CircleCheck, ink: "text-success" },
  info: { icon: Info, ink: "text-fg-subtle" },
  warning: { icon: TriangleAlert, ink: "text-warning" },
  problem: { icon: OctagonAlert, ink: "text-danger" },
};

export default function SystemPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, isFetching, refetch } = useSystem();

  return (
    <AdminPage
      title={t("admin.system.title")}
      description={t("admin.system.description")}
      actions={
        <Button variant="secondary" size="sm" onClick={() => void refetch()} loading={isFetching && !isPending}>
          {t("admin.system.checkAgain")}
        </Button>
      }
    >
      {isPending ? (
        <div className="space-y-4" aria-label={t("admin.person.loading")}>
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      ) : isError || !data ? (
        <LoadFailed message={t("admin.system.loadFailed")} />
      ) : (
        <>
          <Checks data={data} />
          <Environment data={data} />
        </>
      )}
    </AdminPage>
  );
}

function Checks({ data }: { data: SystemInfo }) {
  const { t } = useTranslation();
  const needsAttention = data.checks.filter((check) => check.status === "warning" || check.status === "problem").length;

  return (
    <AdminCard
      title={t("admin.system.health")}
      subtitle={needsAttention === 0 ? t("admin.system.allGood") : t("admin.system.attention", { count: needsAttention })}
    >
      <ul className="divide-y divide-line border-t border-line">
        {data.checks.map((check) => {
          const { icon: Icon, ink } = statusStyle[check.status];
          return (
            <li key={check.key} className="flex items-start gap-3.5 py-3.5 last:pb-0">
              <Icon className={cn("mt-0.5 size-5 shrink-0", ink)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem]">{check.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed break-words text-fg-muted">{check.detail}</p>
              </div>
              <span className={cn("shrink-0 text-sm", ink)}>{t(`admin.system.statuses.${check.status}`)}</span>
            </li>
          );
        })}
      </ul>
    </AdminCard>
  );
}

function Environment({ data }: { data: SystemInfo }) {
  const { t } = useTranslation();
  const rows: [string, string][] = [
    [t("admin.system.rows.environment"), data.app.environment],
    [t("admin.system.rows.debug"), data.app.debug ? t("admin.system.on") : t("admin.system.off")],
    [t("admin.system.rows.laravel"), data.app.laravel],
    [t("admin.system.rows.php"), data.app.php],
    [
      t("admin.system.rows.database"),
      `${data.services.database}${data.services.database_size !== null ? ` · ${formatBytes(data.services.database_size)}` : ""}`,
    ],
    [
      t("admin.system.rows.queue"),
      `${data.services.queue}${data.services.pending_jobs !== null ? ` · ${t("admin.system.waiting", { count: formatCount(data.services.pending_jobs) })}` : ""}`,
    ],
    [t("admin.system.rows.failedJobs"), formatCount(data.services.failed_jobs)],
    [t("admin.system.rows.email"), data.services.mail],
    [t("admin.system.rows.sms"), data.services.sms],
    [t("admin.system.rows.photos"), `${formatCount(data.storage.avatars)} · ${formatBytes(data.storage.avatar_bytes)}`],
    [t("admin.system.rows.timezone"), data.app.timezone],
  ];

  return (
    <AdminCard title={t("admin.system.environment")}>
      <dl className="grid gap-x-10 border-t border-line text-[0.9375rem] sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="min-w-0 text-end break-words">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </AdminCard>
  );
}
