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
    <section
      aria-labelledby={title ? titleId : undefined}
      className="card p-5 sm:p-7"
    >
      {title && (
        <div className="mb-5">
          <h2 id={titleId} className="font-display text-lg font-bold tracking-[-0.015em] text-fg">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm leading-relaxed text-fg-muted">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}
