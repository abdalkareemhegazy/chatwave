import { useId, type ReactNode } from "react";

/** One group of related settings on a settings page. */
export function SettingsCard({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  const titleId = useId();

  return (
    <section aria-labelledby={title ? titleId : undefined} className="card p-5 sm:p-6">
      {(title || description) && (
        <div className="mb-5 space-y-1">
          {title && (
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
          )}
          {description && <p className="text-sm leading-relaxed text-fg-muted">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}
