import { AlertDialog } from "radix-ui";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Message } from "../../types/message";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { MessageSnippet } from "./MessageSnippet";
import { Button } from "../ui/Button";
import { alertContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";

interface DeleteMessageDialogProps {
  message: Message | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: (message: Message, forEveryone: boolean) => void;
}

export function DeleteMessageDialog({ message, deleting, onCancel, onConfirm }: DeleteMessageDialogProps) {
  const { t } = useTranslation();
  const meId = useAuthStore((s) => s.user?.id);
  const canHide = useAuthStore(selectCan("chats.organize"));
  const mine = message?.sender.id === meId;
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
            {t(mine ? "chat.delete.body" : "chat.delete.bodyForMe")}
          </AlertDialog.Description>

          {message && (
            <div className="mt-4 rounded-xl border-s-[3px] border-line-strong bg-fg/5 px-3 py-2 text-sm text-fg-muted">
              <MessageSnippet message={message} className="line-clamp-3" />
            </div>
          )}

          <div className="mt-7 flex flex-col gap-2">
            {mine && (
              <Button variant="danger" loading={deleting} onClick={() => message && onConfirm(message, true)}>
                {t("chat.delete.forEveryone")}
              </Button>
            )}
            {canHide && (
              <Button variant={mine ? "secondary" : "danger"} disabled={deleting} onClick={() => message && onConfirm(message, false)}>
                {t("chat.delete.forMe")}
              </Button>
            )}
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">{t("common.cancel")}</Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
