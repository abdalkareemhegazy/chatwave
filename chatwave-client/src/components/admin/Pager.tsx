import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";

/** The foot of a long list: where you are in it, and the pages before and after. */
export function Pager({
  page,
  pages,
  previous,
  next,
  summary,
  onChange,
}: {
  page: number;
  pages: number;
  previous: string;
  next: string;
  /** "1–20 of 134" */
  summary?: string;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("admin.pagination.label")} className="flex items-center gap-2 border-t border-line px-5 py-3">
      <p className="me-auto text-sm text-fg-muted">{summary}</p>
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="-ms-1 size-4 rtl:rotate-180" aria-hidden="true" />
        {previous}
      </Button>
      <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {next}
        <ChevronRight className="-me-1 size-4 rtl:rotate-180" aria-hidden="true" />
      </Button>
    </nav>
  );
}
