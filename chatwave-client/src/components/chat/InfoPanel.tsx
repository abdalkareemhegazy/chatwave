import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { ArrowLeft, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { Avatar } from "../ui/Avatar";
import { IconButton } from "../ui/IconButton";
import { listLabel } from "../ui/listStyles";

/**
 * Details beside a chat: full screen on phones, a drawer over the chat on medium screens, a
 * column beside it on wide ones.
 */
export function InfoPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <aside
      aria-label={title}
      className={cn(
        "absolute inset-y-0 end-0 z-20 flex w-full animate-slide-in flex-col bg-surface rtl:[--slide-x:-24px]",
        // Medium screens: a drawer over the chat. Wide screens: a column beside it.
        "md:max-w-sm md:border-s md:border-line md:shadow-pop",
        "xl:static xl:z-auto xl:w-[23rem] xl:max-w-none xl:shrink-0 xl:shadow-none",
      )}
    >
      <header className="flex h-16 shrink-0 items-center gap-1.5 border-b border-line px-2 md:px-3">
        {/* Phones treat the panel as a screen of its own, so it gets a back arrow. */}
        <IconButton icon={ArrowLeft} label={t("chat.info.close")} className="md:hidden rtl:[&_svg]:rotate-180" onClick={onClose} />
        <IconButton icon={X} label={t("chat.info.close")} className="hidden md:inline-grid" onClick={onClose} />
        <h2 className="text-base font-semibold">{title}</h2>
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 divide-y divide-line overflow-y-auto pb-6">{children}</div>
    </aside>
  );
}

/** Who or what the chat is with: a large photo and a name. */
export function PanelHero({ name, src, onViewPhoto, photoButton, children }: { name: string; src: string | null | undefined; onViewPhoto: () => void; photoButton?: ReactNode; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col items-center px-6 pt-8 pb-6 text-center">
      <div className="relative">
        {src ? (
          <button
            type="button"
            onClick={onViewPhoto}
            className="block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Avatar name={name} src={src} size="2xl" />
            <span className="sr-only">{t("chat.info.viewPhoto", { name })}</span>
          </button>
        ) : (
          <Avatar name={name} size="2xl" />
        )}
        {photoButton}
      </div>
      <h3 className="mt-4 text-xl leading-snug font-semibold break-words">
        <bdi>{name}</bdi>
      </h3>
      {children}
    </section>
  );
}

/** One part of the panel, under a small heading. */
export function PanelSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("px-6 py-5", className)}>
      <h4 className={listLabel}>{title}</h4>
      {children}
    </section>
  );
}

export function PanelAction({
  icon: Icon,
  children,
  onClick,
  disabled,
  danger = false,
}: {
  icon: LucideIcon;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-h-12 w-full items-center gap-4 px-6 py-2.5 text-start text-[0.9375rem] leading-snug transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-60",
        danger ? "text-danger enabled:hover:bg-danger-soft" : "text-fg enabled:hover:bg-surface-2",
      )}
    >
      <Icon className={cn("size-5 shrink-0", !danger && "text-fg-muted")} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </button>
  );
}

/** Full-size profile photo. Click outside it, press Esc, or use the button to close. */
export function PhotoViewer({
  open,
  onOpenChange,
  src,
  name,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string;
  name: string;
}) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/90" />
        <Dialog.Content
          aria-describedby={undefined}
          onClick={() => onOpenChange(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none sm:p-10"
        >
          <Dialog.Title className="sr-only">{t("chat.info.photo", { name })}</Dialog.Title>
          <img
            src={src}
            alt={t("chat.info.photoAlt", { name })}
            onClick={(event) => event.stopPropagation()}
            className="max-h-full w-[min(100%,32rem)] animate-pop object-contain"
          />
          <Dialog.Close
            aria-label={t("chat.info.closePhoto")}
            className="absolute end-4 top-4 grid size-11 place-items-center rounded-full text-white/85 transition-colors duration-150 outline-none hover:bg-white/12 hover:text-white focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="size-6" aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
