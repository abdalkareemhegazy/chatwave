import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";

/** A page of the dashboard: its name at the top with its controls, and its content under that. */
export function AdminPage({
  title,
  description,
  back,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** The page this one was opened from. */
  back?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <>
      <header className="z-10 flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-line bg-surface px-4 py-2.5 md:px-6 lg:sticky lg:top-0">
        {back && (
          <Link
            to={back}
            aria-label={t("common.back")}
            className="-ms-2 -me-2 grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors duration-150 hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        )}
        <div className="min-w-0 flex-1 basis-60">
          {/* On phones and tablets the open tab already says it. */}
          <h1 className={cn("truncate text-lg leading-snug font-semibold", !back && "max-lg:sr-only")}>{title}</h1>
          {description && <p className="text-[0.8125rem] leading-snug text-pretty text-fg-muted">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="mx-auto w-full max-w-6xl space-y-4 p-3 sm:p-4 md:p-6">{children}</div>
    </>
  );
}

/** One subject on a dashboard page. */
export function AdminCard({
  title,
  subtitle,
  action,
  className,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("card p-5", className)}>
      <header className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-fg-muted">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Instead of a page's content, when it couldn't be loaded. */
export function LoadFailed({ message, onRetry }: { message: string; onRetry?: ReactNode }) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="text-[0.9375rem] text-fg-muted">{message}</p>
      {onRetry && <div className="mt-4">{onRetry}</div>}
    </div>
  );
}
