import { AlertDialog } from "radix-ui";
import { Mic, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Message } from "../../types/message";
import { Button } from "../ui/Button";
import { alertContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";

interface DeleteMessageDialogProps {
  message: Message | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: (message: Message) => void;
}

export function DeleteMessageDialog({ message, deleting, onCancel, onConfirm }: DeleteMessageDialogProps) {
  const { t } = useTranslation();
  return (
    <AlertDialog.Root open={message !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={dialogOverlay} />
        <AlertDialog.Content className={`${alertContent} max-w-sm`}>
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger">
            <Trash2 className="size-6" aria-hidden="true" />
          </span>
          <AlertDialog.Title className={dialogTitle}>{t("chat.delete.title")}</AlertDialog.Title>
          <AlertDialog.Description className={dialogDescription}>
            {t("chat.delete.body")}
          </AlertDialog.Description>

          {message?.type === "audio" && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border-s-[3px] border-line-strong bg-fg/5 px-3 py-2 text-sm text-fg-muted">
              <Mic className="size-4 shrink-0" aria-hidden="true" />
              {t("chat.voice.label")}
            </p>
          )}

          {message?.body && (
            <p
              dir="auto"
              className="mt-4 line-clamp-3 rounded-xl border-s-[3px] border-line-strong bg-fg/5 px-3 py-2 text-sm text-fg-muted"
            >
              {message.body}
            </p>
          )}

          <div className="mt-7 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">{t("common.cancel")}</Button>
            </AlertDialog.Cancel>
            <Button variant="danger" loading={deleting} onClick={() => message && onConfirm(message)}>
              {t("common.delete")}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
