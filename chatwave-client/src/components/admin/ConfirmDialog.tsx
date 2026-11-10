import { useState, type ReactNode } from "react";
import { AlertDialog } from "radix-ui";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";
import { alertContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";

/**
 * Asks before an admin action. With `reasonLabel`, also asks for an optional reason, which
 * is saved in the audit log.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  danger = false,
  pending,
  reasonLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  pending: boolean;
  reasonLabel?: string;
  onConfirm: (reason: string) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setReason("");
        onOpenChange(next);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={dialogOverlay} />
        <AlertDialog.Content className={`${alertContent} max-w-md`}>
          <AlertDialog.Title className={dialogTitle}>{title}</AlertDialog.Title>
          <AlertDialog.Description className={dialogDescription}>{description}</AlertDialog.Description>

          {reasonLabel && (
            <div className="mt-5 space-y-1.5">
              <label htmlFor="admin-reason" className="text-[0.8125rem] font-semibold text-fg">
                {reasonLabel} <span className="font-normal text-fg-subtle">{t("admin.confirm.optional")}</span>
              </label>
              <textarea
                id="admin-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={255}
                rows={3}
                placeholder={t("admin.confirm.adminsOnly")}
                className="w-full resize-none rounded-2xl border border-line bg-surface-2/70 px-4 py-3 text-base text-fg outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-fg-subtle/85 hover:border-line-strong focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/15 md:text-sm"
              />
            </div>
          )}

          <div className="mt-7 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">{t("common.cancel")}</Button>
            </AlertDialog.Cancel>
            <Button variant={danger ? "danger" : "primary"} loading={pending} onClick={() => onConfirm(reason)}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
