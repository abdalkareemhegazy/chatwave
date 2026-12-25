import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";
import { LogoMark } from "../ui/Logo";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
const key = "rounded border border-line-strong bg-surface px-1.5 font-sans text-xs text-fg-muted";

/** Shown beside the list on wide screens when no conversation is open. */
export function EmptyThread({ onNewChat }: { onNewChat: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-canvas p-8 text-center">
      <LogoMark className="size-20" />
      <h1 className="mt-6 text-2xl leading-snug font-semibold">{t("chat.empty.title")}</h1>
      <p className="mt-2 max-w-sm leading-relaxed text-pretty text-fg-muted">{t("chat.empty.body")}</p>
      <Button className="mt-6" onClick={onNewChat}>
        {t("chat.empty.newChat")}
      </Button>
      <p className="mt-4 text-sm text-fg-subtle">
        {t("chat.empty.orPress")}{" "}
        <span dir="ltr" className="ms-1 inline-flex gap-1">
          <kbd className={key}>{isMac ? "⌘" : "Ctrl"}</kbd>
          <kbd className={key}>K</kbd>
        </span>
      </p>
    </div>
  );
}
