import type { ReactNode } from "react";
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { formatCount, formatPercent } from "./charts/chartUtils";
import { Sparkline } from "./charts/Sparkline";

interface Delta {
  current: number;
  previous: number;
  /** "vs previous 30 days" */
  period: string;
}

// The tint of the icon tile only: decoration, never data.
const tones = {
  brand: "bg-primary-soft text-primary-soft-fg",
  sky: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  emerald: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
};

/**
 * A headline number: label, value, optional change against the previous period (with an
 * arrow, so it never relies on color) and an optional sparkline.
 */
export function StatTile({
  label,
  value,
  icon: Icon,
  tone = "brand",
  delta,
  trend,
  footnote,
}: {
  label: string;
  value: number;
  icon?: LucideIcon;
  tone?: keyof typeof tones;
  delta?: Delta;
  trend?: number[];
  footnote?: ReactNode;
}) {
  return (
    <div className="card flex flex-col p-5 transition-transform duration-300 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-fg-muted">{label}</p>
        {Icon && (
          <span className={cn("-mt-1 -me-1 grid size-10 shrink-0 place-items-center rounded-[0.875rem]", tones[tone])}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="font-display text-[2.25rem] leading-none font-extrabold tracking-[-0.035em] text-fg tabular-nums">{formatCount(value)}</p>
        {trend && <Sparkline values={trend} />}
      </div>
      <div className="mt-3.5 text-[0.8125rem] text-fg-muted">{delta ? <DeltaText delta={delta} /> : footnote}</div>
    </div>
  );
}

function DeltaText({ delta }: { delta: Delta }) {
  const { t } = useTranslation();
  const change = delta.current - delta.previous;
  const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
  const amount =
    delta.previous > 0
      ? formatPercent(Math.round((change / delta.previous) * 100) / 100, true)
      : change > 0
        ? `+${formatCount(change)}`
        : t("admin.overview.noChange");

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
          change > 0 ? "bg-success-soft text-success" : change < 0 ? "bg-danger-soft text-danger" : "bg-fg/6 text-fg-muted",
        )}
      >
        <Icon className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
        <bdi>{amount}</bdi>
      </span>
      <span>{delta.period}</span>
    </span>
  );
}
