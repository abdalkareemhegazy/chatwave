import { useTranslation } from "react-i18next";
import { useConversations } from "../../hooks/useConversations";
import { useStarred } from "../../hooks/useMessageActions";
import { getErrorMessage } from "../../lib/errors";
import { Button } from "../ui/Button";
import { DialogHeader } from "../ui/DialogHeader";
import { Modal } from "../ui/Modal";
import { Skeleton } from "../ui/Skeleton";
import { MessageResult } from "./MessageResults";

/** Messages you starred, from every chat. */
export function StarredDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { data: conversations } = useConversations();
  const starred = useStarred(open);
  const messages = starred.data?.pages.flatMap((page) => page.messages) ?? [];

  return (
    <Modal open={open} onOpenChange={onOpenChange} className="top-[10vh] max-h-[80vh] max-w-md">
      <DialogHeader title={t("chat.starred.title")} />
      <div className="scrollbar-thin min-h-44 overflow-y-auto border-t border-line p-2">
        {starred.isPending ? (
          <Skeleton className="m-2 h-14 rounded-control" />
        ) : starred.isError ? (
          <p className="p-4 text-[0.9375rem] text-fg-muted">{getErrorMessage(starred.error)}</p>
        ) : messages.length === 0 ? (
          <p className="px-6 py-12 text-center text-[0.9375rem] leading-relaxed text-pretty text-fg-muted">{t("chat.starred.empty")}</p>
        ) : (
          <ul>
            {messages.map((message) => (
              <MessageResult key={message.id} message={message} term="" chat={conversations?.find((c) => c.id === message.conversation_id)} onOpen={() => onOpenChange(false)} />
            ))}
          </ul>
        )}
        {starred.hasNextPage && (
          <Button variant="secondary" size="sm" className="mt-2 w-full" loading={starred.isFetchingNextPage} onClick={() => void starred.fetchNextPage()}>
            {t("chat.search.more")}
          </Button>
        )}
      </div>
    </Modal>
  );
}
