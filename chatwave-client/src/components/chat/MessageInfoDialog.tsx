import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getMessageInfo } from "../../api/actions";
import { getErrorMessage } from "../../lib/errors";
import { formatDayLabel, formatTime } from "../../lib/utils";
import type { Message } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { DialogHeader } from "../ui/DialogHeader";
import { listLabel } from "../ui/listStyles";
import { Modal } from "../ui/Modal";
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
    <Modal open={message !== null} onOpenChange={(open) => !open && onClose()} className="top-[14vh] max-h-[72vh] max-w-sm">
      <DialogHeader title={t("chat.messageInfo.title")} />
      {message && (
        <div className="relative icon-pattern flex shrink-0 justify-end bg-chat p-5">
          <div className="max-w-full rounded-bubble bg-bubble-out px-2.5 pt-1.5 pb-1 text-[0.9375rem] shadow-bubble">
            <MessageSnippet message={message} className="line-clamp-3" />
            <p className="text-end text-[0.6875rem] text-bubble-out-muted">
              {formatDayLabel(message.created_at)} · {formatTime(message.created_at)}
            </p>
          </div>
        </div>
      )}
      <div className="scrollbar-thin divide-y divide-line overflow-y-auto px-6 pb-3">
        {info.isError ? (
          <p className="py-5 text-[0.9375rem] text-fg-muted">{getErrorMessage(info.error)}</p>
        ) : info.isPending ? (
          <Skeleton className="my-5 h-12 rounded-control" />
        ) : (
          (["seen", "delivered", "sent"] as const).map((status) => {
            const people = info.data.filter((person) => person.status === status);
            if (people.length === 0) return null;
            return (
              <section key={status} className="py-4">
                <h3 className={`${listLabel} flex items-center gap-1.5 pb-1.5`}>
                  <MessageStatusIcon status={status} />
                  <span aria-hidden="true">{t(`chat.messageInfo.${status}`)}</span>
                </h3>
                <ul>
                  {people.map(({ user }) => (
                    <li key={user.id} className="flex items-center gap-3 py-1.5">
                      <Avatar name={user.name} src={user.avatar} size="sm" />
                      <bdi className="truncate text-[0.9375rem]">{user.name}</bdi>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </Modal>
  );
}
