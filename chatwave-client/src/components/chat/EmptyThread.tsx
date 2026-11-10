import { SquarePen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";
import { LogoMark } from "../ui/Logo";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
const kbd =
  "rounded-lg border border-line-strong bg-surface px-2 py-0.5 font-sans text-[0.6875rem] font-bold text-fg-muted shadow-[0_2px_0_var(--line-strong)]";

/** Shown beside the list on wide screens when no conversation is open. */
export function EmptyThread({ onNewChat }: { onNewChat: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="thread-wallpaper relative flex flex-1 flex-col items-center justify-center overflow-hidden p-8 text-center">
      <div className="stagger-rise relative flex flex-col items-center">
        {/* The mark, floating on its own light. */}
        <span className="relative grid place-items-center">
          <span aria-hidden="true" className="absolute size-44 animate-glow-pulse rounded-full bg-primary/25 blur-3xl" />
          <span className="relative grid size-24 animate-float place-items-center rounded-[2rem] bg-surface shadow-pop ring-1 ring-line">
            <LogoMark className="size-14" />
          </span>
        </span>
        <h1 className="mt-9 font-display text-[2rem] leading-tight font-extrabold tracking-[-0.035em]">{t("chat.empty.title")}</h1>
        <p className="mt-2.5 max-w-sm text-[0.9375rem] leading-relaxed text-fg-muted">{t("chat.empty.body")}</p>
        <div>
          <Button size="lg" className="mt-8" onClick={onNewChat}>
            <SquarePen className="size-4" aria-hidden="true" />
            {t("chat.empty.newChat")}
          </Button>
        </div>
        <p className="mt-5 text-xs font-medium text-fg-subtle">
          {t("chat.empty.orPress")}{" "}
          <span dir="ltr" className="ms-1 inline-flex gap-1">
            <kbd className={kbd}>{isMac ? "⌘" : "Ctrl"}</kbd>
            <kbd className={kbd}>K</kbd>
          </span>
        </p>
      </div>
    </div>
  );
}
