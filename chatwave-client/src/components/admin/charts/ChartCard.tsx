import { useState, type ReactNode } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../../lib/utils";
import { IconButton } from "../../ui/IconButton";
import { AdminCard } from "../AdminPage";
import { formatCount } from "./chartUtils";

/**
 * A chart with its title, and a switch to the same numbers as a table (the accessible twin
 * of every chart).
 */
export function ChartCard({
  title,
  subtitle,
  chart,
  table,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  const [showTable, setShowTable] = useState(false);

  return (
    <AdminCard
      title={title}
      subtitle={subtitle}
      className={className}
      action={
        <IconButton
          icon={showTable ? BarChart3 : Table2}
          label={showTable ? t("admin.chart.chart") : t("admin.chart.table")}
          className="-me-2 -mt-2"
          onClick={() => setShowTable((value) => !value)}
        />
      }
    >
      {showTable ? table : chart}
    </AdminCard>
  );
}

/** A compact table of values for a chart's table view. */
export function ValueTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <div className="scrollbar-thin max-h-64 overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-[0.8125rem] text-fg-subtle shadow-[0_1px_0_var(--line)]">
          <tr>
            {columns.map((column, i) => (
              <th key={column} scope="col" className={cn("py-2 pe-2 font-medium", i === 0 ? "text-start" : "text-end")}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={String(row[0])}>
              {row.map((cell, i) => (
                <td key={i} className={cn("py-2 pe-2", i === 0 ? "text-fg-muted" : "text-end tabular-nums")}>
                  {typeof cell === "number" ? formatCount(cell) : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
