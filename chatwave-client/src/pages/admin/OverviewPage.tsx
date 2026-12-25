import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { useOverview } from "../../hooks/useAdmin";
import { useNow } from "../../hooks/useNow";
import { signInIdentifier } from "../../lib/account";
import { cn, formatMoment } from "../../lib/utils";
import type { Overview, RangeDays } from "../../types/admin";
import { ActivityList } from "../../components/admin/ActivityList";
import { AdminCard, AdminPage, LoadFailed } from "../../components/admin/AdminPage";
import { StatTile, StatTiles } from "../../components/admin/StatTile";
import { AreaChart } from "../../components/admin/charts/AreaChart";
import { ChartCard, ValueTable } from "../../components/admin/charts/ChartCard";
import { ColumnChart } from "../../components/admin/charts/ColumnChart";
import { SegmentedBar } from "../../components/admin/charts/SegmentedBar";
import { formatCount, formatDay, formatPercent } from "../../components/admin/charts/chartUtils";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { OneLine } from "../../components/ui/OneLine";
import { segmentedItem, segmentedRoot } from "../../components/ui/segmentedStyles";
import { Skeleton } from "../../components/ui/Skeleton";
import { TextLink } from "../../components/ui/TextLink";

const RANGES: RangeDays[] = [7, 30, 90];

/** "30 days", with the right plural in each language. */
const period = (days: number) => i18n.t("admin.days", { count: days });
const unit = (noun: "messages" | "people" | "accounts") => (count: number) => i18n.t(`admin.units.${noun}`, { count });

export default function OverviewPage() {
  const { t } = useTranslation();
  const [days, setDays] = useState<RangeDays>(30);
  const { data, isPending, isError, isFetching, isPlaceholderData, refetch } = useOverview(days);
  const dimmed = isPlaceholderData || (isFetching && !isPending);

  return (
    <AdminPage
      title={t("admin.overview.title")}
      description={t("admin.overview.description")}
      actions={
        <div className="flex items-center gap-1.5">
          <div role="radiogroup" aria-label={t("admin.overview.rangeLabel")} className={segmentedRoot}>
            {RANGES.map((range) => (
              <button
                key={range}
                type="button"
                role="radio"
                aria-checked={days === range}
                aria-label={t("admin.overview.last", { period: period(range) })}
                onClick={() => setDays(range)}
                className={segmentedItem(days === range)}
              >
                {period(range)}
              </button>
            ))}
          </div>
          <IconButton
            icon={RefreshCw}
            label={t("admin.overview.refresh")}
            disabled={isFetching}
            className={cn(isFetching && !isPending && "[&_svg]:animate-spin")}
            onClick={() => void refetch()}
          />
        </div>
      }
    >
      {isPending ? (
        <OverviewSkeleton />
      ) : isError || !data ? (
        <LoadFailed
          message={t("admin.overview.loadFailed")}
          onRetry={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : (
        <div className={cn("space-y-4 transition-opacity", dimmed && "opacity-60")}>
          <Totals data={data} />
          <div className="grid gap-4 xl:grid-cols-3">
            <MessagesCard data={data} className="xl:col-span-2" />
            <AccountsCard data={data} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <DailyCard data={data} field="senders" />
            <DailyCard data={data} field="sign_ups" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <RecentSignUps data={data} />
            <AdminCard title={t("admin.overview.recentActivity")} action={<CardLink to="/admin/activity">{t("admin.overview.allActivity")}</CardLink>}>
              <ActivityList entries={data.recent_activity} empty={t("admin.overview.noActions")} />
            </AdminCard>
          </div>
          <p className="text-center text-[0.8125rem] text-fg-subtle">{t("admin.overview.timezone", { zone: data.range.timezone })}</p>
        </div>
      )}
    </AdminPage>
  );
}

function Totals({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const { totals, range, series } = data;
  const vs = t("admin.overview.vsPrevious", { period: period(range.days) });

  return (
    <StatTiles>
      <StatTile
        label={t("admin.overview.columns.messages")}
        value={totals.messages}
        delta={{ current: totals.messages, previous: totals.messages_previous, period: vs }}
        trend={series.map((day) => day.messages)}
      />
      <StatTile
        label={t("admin.overview.signUpsTitle")}
        value={totals.sign_ups}
        delta={{ current: totals.sign_ups, previous: totals.sign_ups_previous, period: vs }}
        trend={series.map((day) => day.sign_ups)}
      />
      <StatTile
        label={t("admin.overview.activeToday")}
        value={totals.active_today}
        footnote={
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-online" aria-hidden="true" />
            {t("admin.overview.onlineNow", { count: formatCount(totals.online_now) })}
          </span>
        }
      />
      <StatTile
        label={t("admin.overview.people")}
        value={totals.people}
        footnote={t("admin.overview.peopleFootnote", { admins: formatCount(totals.admins), suspended: formatCount(totals.suspended) })}
      />
    </StatTiles>
  );
}

function MessagesCard({ data, className }: { data: Overview; className?: string }) {
  const { t } = useTranslation();
  const points = data.series.map((day) => ({ date: day.date, value: day.messages }));
  const description = t("admin.overview.messagesSummary", { period: period(data.range.days), count: formatCount(data.totals.messages) });

  return (
    <ChartCard
      className={className}
      title={t("admin.overview.messagesPerDay")}
      subtitle={description}
      chart={<AreaChart points={points} seriesLabel={unit("messages")} description={description} height={260} />}
      table={
        <ValueTable
          columns={[t("admin.overview.columns.day"), t("admin.overview.columns.messages")]}
          rows={points.map((point) => [formatDay(point.date, "long"), point.value])}
        />
      }
    />
  );
}

function DailyCard({ data, field }: { data: Overview; field: "senders" | "sign_ups" }) {
  const { t } = useTranslation();
  const senders = field === "senders";
  const title = senders ? t("admin.overview.sendersTitle") : t("admin.overview.signUpsTitle");
  const points = data.series.map((day) => ({ date: day.date, value: day[field] }));
  const peak = Math.max(0, ...points.map((point) => point.value));
  const description = t("admin.overview.dailyDescription", { title, period: period(data.range.days), peak: formatCount(peak) });

  return (
    <ChartCard
      title={title}
      subtitle={senders ? t("admin.overview.sendersSubtitle") : t("admin.overview.signUpsSubtitle")}
      chart={<ColumnChart points={points} seriesLabel={unit(senders ? "people" : "accounts")} description={description} />}
      table={
        <ValueTable
          columns={[t("admin.overview.columns.day"), senders ? t("admin.overview.columns.people") : t("admin.overview.columns.accounts")]}
          rows={points.map((point) => [formatDay(point.date, "long"), point.value])}
        />
      }
    />
  );
}

function AccountsCard({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const { totals } = data;
  const email = totals.people - totals.phone_accounts;
  const parts = [
    { key: "email", label: t("admin.overview.email"), value: email, color: "bg-viz-1", unit: unit("people")(email) },
    {
      key: "phone",
      label: t("admin.overview.phone"),
      value: totals.phone_accounts,
      color: "bg-viz-2",
      unit: unit("people")(totals.phone_accounts),
    },
  ];
  const share = (value: number) => formatPercent(totals.people ? Math.round((value / totals.people) * 100) / 100 : 0);

  return (
    <ChartCard
      title={t("admin.overview.signInTitle")}
      subtitle={t("admin.overview.allAccounts", { count: formatCount(totals.people) })}
      chart={
        <>
          <SegmentedBar parts={parts} label={t("admin.overview.byMethod")} />
          <dl className="mt-5 divide-y divide-line border-t border-line text-[0.9375rem]">
            <Figure label={t("admin.overview.figures.conversations")} value={totals.conversations} />
            <Figure label={t("admin.overview.figures.online")} value={totals.online_now} />
            <Figure label={t("admin.overview.figures.admins")} value={totals.admins} />
            <Figure label={t("admin.overview.figures.suspended")} value={totals.suspended} />
          </dl>
        </>
      }
      table={
        <ValueTable
          columns={[t("admin.overview.columns.method"), t("admin.overview.columns.people"), t("admin.overview.columns.share")]}
          rows={parts.map((part) => [part.label, part.value, share(part.value)])}
        />
      }
    />
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 last:pb-0">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{formatCount(value)}</dd>
    </div>
  );
}

function RecentSignUps({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const now = useNow(60_000);

  return (
    <AdminCard title={t("admin.overview.newest")} action={<CardLink to="/admin/people">{t("admin.overview.everyone")}</CardLink>}>
      <ul className="-mx-2 -mb-2">
        {data.recent_sign_ups.map((person) => (
          <li key={person.id}>
            <Link
              to={`/admin/people/${person.id}`}
              className="flex items-center gap-3.5 rounded-lg px-2 py-2 outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar name={person.name} src={person.avatar} />
              <span className="min-w-0 flex-1">
                <OneLine className="text-[0.9375rem] leading-snug">{person.name}</OneLine>
                <OneLine dir="ltr" className="text-[0.8125rem] text-fg-subtle">
                  {signInIdentifier(person)}
                </OneLine>
              </span>
              <span className="shrink-0 text-[0.8125rem] text-fg-subtle">{formatMoment(person.created_at, now, "joined")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}

/** From a card with the latest few to the page with all of them. */
function CardLink({ to, children }: { to: string; children: string }) {
  return (
    <TextLink to={to} className="shrink-0 pt-0.5 text-sm">
      {children}
    </TextLink>
  );
}

function OverviewSkeleton() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" aria-label={t("admin.overview.loading")}>
      <Skeleton className="h-64 rounded-card xl:h-32" />
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-88 rounded-card xl:col-span-2" />
        <Skeleton className="h-88 rounded-card" />
      </div>
    </div>
  );
}
