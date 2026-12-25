import { Dialog } from "radix-ui";
import { ArrowLeft, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { dialogTitle } from "./dialogStyles";
import { IconButton } from "./IconButton";

/** The top of a dialog: what it's for, a way to close it, and a way back where there are steps. */
export function DialogHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <header className={cn("flex h-16 shrink-0 items-center gap-1.5 pe-3", onBack ? "ps-3" : "ps-6")}>
      {onBack && <IconButton icon={ArrowLeft} label={t("common.back")} className="rtl:[&_svg]:rotate-180" onClick={onBack} />}
      <Dialog.Title className={cn(dialogTitle, "min-w-0 flex-1 truncate")}>{title}</Dialog.Title>
      <Dialog.Close asChild>
        <IconButton icon={X} label={t("common.close")} />
      </Dialog.Close>
    </header>
  );
}
