import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getMessageInfo } from "../../api/actions";
import { getErrorMessage } from "../../lib/errors";
import { formatDayLabel, formatTime } from "../../lib/utils";
import type { Message } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { dialogContent, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { Skeleton } from "../ui/Skeleton";
import { MessageSnippet } from "./MessageSnippet";
import { MessageStatusIcon } from "./MessageStatusIcon";

/** Who has seen your message, whose app has it, and who it's still on its way to. */
export function MessageInfoDialog({ message, onClose }: { message: Message | null; onClose: () => void }) {
  const { t } = useTranslation();
  const info = useQuery({
    queryKey: ["message-info", message?.id],
    queryFn: ({ signal }) => getMessageInfo(message?.id ?? 0, signal),
    enabled: message !== null,
    refetchInterval: 5000,
  });

  return (
    <Dialog.Root open={message !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[14vh] max-h-[72vh] max-w-sm`}>
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <Dialog.Title className={dialogTitle}>{t("chat.messageInfo.title")}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" />
            </Dialog.Close>
          </div>
          {message && (
            <div className="mx-6 mt-3 rounded-xl border-s-[3px] border-primary bg-primary-soft px-3 py-2 text-sm text-fg-muted">
              <MessageSnippet message={message} className="line-clamp-2" />
              <p className="mt-1 text-xs text-fg-subtle">
                {formatDayLabel(message.created_at)} · {formatTime(message.created_at)}
              </p>
            </div>
          )}
          <div className="scrollbar-thin mt-3 overflow-y-auto px-3 pb-5">
            {info.isError ? (
              <p className="px-3 py-4 text-sm text-fg-muted">{getErrorMessage(info.error)}</p>
            ) : info.isPending ? (
              <Skeleton className="mx-3 mt-2 h-12 rounded-2xl" />
            ) : (
              (["seen", "delivered", "sent"] as const).map((status) => {
                const people = info.data.filter((person) => person.status === status);
                if (people.length === 0) return null;
                return (
                  <section key={status} className="pt-3">
                    <h3 className="flex items-center gap-1.5 px-3 pb-1.5 text-xs font-bold text-fg-subtle">
                      <MessageStatusIcon status={status} />
                      <span aria-hidden="true">{t(`chat.messageInfo.${status}`)}</span>
                    </h3>
                    <ul>
                      {people.map(({ user }) => (
                        <li key={user.id} className="flex items-center gap-3 px-3 py-1.5">
                          <Avatar name={user.name} src={user.avatar} size="sm" />
                          <bdi className="truncate text-sm font-semibold">{user.name}</bdi>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
