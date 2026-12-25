import { Dialog } from "radix-ui";
import { Star, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useConversations } from "../../hooks/useConversations";
import { useStarred } from "../../hooks/useMessageActions";
import { getErrorMessage } from "../../lib/errors";
import { Button } from "../ui/Button";
import { dialogContent, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { Skeleton } from "../ui/Skeleton";
import { MessageResult } from "./MessageResults";

/** Messages you starred, from every chat. */
export function StarredDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { data: conversations } = useConversations();
  const starred = useStarred(open);
  const messages = starred.data?.pages.flatMap((page) => page.messages) ?? [];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[10vh] max-h-[80vh] max-w-md`}>
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <Dialog.Title className={dialogTitle}>{t("chat.starred.title")}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" />
            </Dialog.Close>
          </div>
          <div className="scrollbar-thin min-h-44 overflow-y-auto border-t border-line/70 p-2.5">
            {starred.isPending ? (
              <Skeleton className="m-2 h-14 rounded-2xl" />
            ) : starred.isError ? (
              <p className="p-4 text-sm text-fg-muted">{getErrorMessage(starred.error)}</p>
            ) : messages.length === 0 ? (
              <p className="flex flex-col items-center gap-4 px-6 py-9 text-center text-sm text-fg-muted">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-soft-fg">
                  <Star className="size-6" aria-hidden="true" />
                </span>
                {t("chat.starred.empty")}
              </p>
            ) : (
              <ul className="space-y-1">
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
