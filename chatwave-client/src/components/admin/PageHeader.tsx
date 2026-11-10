import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
      <div className="min-w-0">
        <h1 className="font-display text-[2rem] leading-tight font-extrabold tracking-[-0.035em] text-fg">{title}</h1>
        {description && <p className="mt-1.5 text-[0.9375rem] text-fg-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
