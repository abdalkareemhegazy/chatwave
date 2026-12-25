import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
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

/** Headline numbers side by side in one card. The gaps show as hairlines, however the tiles wrap. */
export function StatTiles({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line xl:grid-cols-4">{children}</div>;
}

/**
 * A headline number: label, value, optional change against the previous period (with an
 * arrow, so it never relies on color) and an optional sparkline.
 */
export function StatTile({
  label,
  value,
  unit,
  delta,
  trend,
  footnote,
}: {
  label: string;
  value: number;
  /** What the value counts, when the label doesn't say: "people". */
  unit?: string;
  delta?: Delta;
  trend?: number[];
  footnote?: ReactNode;
}) {
  return (
    <div className="flex flex-col bg-surface p-4 sm:p-5">
      <p className="text-sm text-fg-muted">{label}</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className="text-3xl leading-tight font-semibold">
          {formatCount(value)}
          {unit && <span className="ms-1.5 text-sm font-normal text-fg-subtle">{unit}</span>}
        </p>
        {trend && (
          <span className="hidden sm:block">
            <Sparkline values={trend} />
          </span>
        )}
      </div>
      {(delta || footnote) && <div className="mt-auto pt-2 text-[0.8125rem] text-fg-subtle">{delta ? <DeltaText delta={delta} /> : footnote}</div>}
    </div>
  );
}

function DeltaText({ delta }: { delta: Delta }) {
  const { t } = useTranslation();
  const change = delta.current - delta.previous;
  const Icon = change > 0 ? ArrowUp : ArrowDown;
  const amount =
    delta.previous > 0
      ? formatPercent(Math.round((change / delta.previous) * 100) / 100, true)
      : change > 0
        ? `+${formatCount(change)}`
        : t("admin.overview.noChange");

  return (
    <>
      <span className={cn("font-medium", change > 0 ? "text-success" : change < 0 ? "text-danger" : "text-fg-muted")}>
        {change !== 0 && <Icon className="me-0.5 inline size-3.5 align-[-0.15em]" aria-hidden="true" />}
        <bdi>{amount}</bdi>
      </span>{" "}
      {delta.period}
    </>
  );
}
