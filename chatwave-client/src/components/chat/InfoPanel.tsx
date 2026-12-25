import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { ArrowLeft, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { IconButton } from "../ui/IconButton";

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
        "absolute inset-y-0 end-0 z-20 flex w-full animate-slide-in flex-col bg-surface rtl:[--slide-x:-28px]",
        // Medium screens: a drawer over the chat. Wide screens: a column beside it.
        "md:max-w-sm md:border-s md:border-line md:shadow-pop",
        "xl:static xl:z-auto xl:w-[22rem] xl:max-w-none xl:shrink-0 xl:bg-surface/65 xl:shadow-none",
      )}
    >
      <header className="flex h-[4.5rem] shrink-0 items-center gap-2 border-b border-line/70 px-2 md:px-3">
        {/* Phones treat the panel as a screen of its own, so it gets a back arrow. */}
        <IconButton icon={ArrowLeft} label={t("chat.info.close")} className="md:hidden rtl:[&_svg]:rotate-180" onClick={onClose} />
        <IconButton icon={X} label={t("chat.info.close")} className="hidden md:inline-grid" onClick={onClose} />
        <h2 className="font-display text-base font-bold tracking-[-0.01em]">{title}</h2>
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3">{children}</div>
    </aside>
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
        "flex w-full items-center gap-3.5 rounded-[1.125rem] px-3.5 py-2.5 text-start text-[0.9375rem] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        danger ? "text-danger hover:bg-danger-soft" : "text-fg hover:bg-fg/5",
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", danger ? "bg-danger-soft" : "bg-primary-soft text-primary-soft-fg")}>
        <Icon className="size-[1.125rem]" aria-hidden="true" />
      </span>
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
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/85 backdrop-blur-md" />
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
            className="max-h-full w-[min(100%,32rem)] animate-pop rounded-[2rem] object-contain shadow-2xl"
          />
          <Dialog.Close
            aria-label={t("chat.info.closePhoto")}
            className="absolute end-4 top-4 grid size-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
