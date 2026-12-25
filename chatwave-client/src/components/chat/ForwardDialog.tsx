import { useMemo, useState } from "react";
import { Dialog } from "radix-ui";
import { Check, SendHorizontal, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useConversations } from "../../hooks/useConversations";
import { useMessageActions } from "../../hooks/useMessageActions";
import { sortChats } from "../../lib/chatList";
import { cn } from "../../lib/utils";
import type { Message } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { dialogContent, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { SearchInput } from "../ui/SearchInput";
import { MessageSnippet } from "./MessageSnippet";

/** Same limit as the API. */
const MAX = 10;

/** Sends a message on to other chats. */
export function ForwardDialog({ message, onClose }: { message: Message | null; onClose: () => void }) {
  return (
    <Dialog.Root open={message !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[10vh] max-h-[80vh] max-w-md`}>
          {message && <ForwardForm message={message} onClose={onClose} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ForwardForm({ message, onClose }: { message: Message; onClose: () => void }) {
  const { t } = useTranslation();
  const { data } = useConversations();
  const { forward } = useMessageActions();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<number[]>([]);
  const chats = useMemo(() => {
    const term = search.trim().toLowerCase();
    return sortChats(data ?? []).filter((c) => c.can_message && (c.name ?? "").toLowerCase().includes(term));
  }, [data, search]);
  const toggle = (id: number) => setChosen((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : ids.length < MAX ? [...ids, id] : ids));

  return (
    <>
      <div className="flex items-start justify-between gap-4 px-6 pt-6">
        <Dialog.Title className={dialogTitle}>{t("chat.forward.title")}</Dialog.Title>
        <Dialog.Close asChild>
          <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" />
        </Dialog.Close>
      </div>
      <div className="mx-6 mt-3 rounded-xl border-s-[3px] border-primary bg-primary-soft px-3 py-2 text-sm text-fg-muted">
        <MessageSnippet message={message} className="line-clamp-2" />
      </div>
      <div className="px-6 pt-4 pb-3">
        <SearchInput value={search} onChange={setSearch} label={t("chat.list.search")} autoFocus />
      </div>
      <ul className="scrollbar-thin min-h-44 flex-1 space-y-0.5 overflow-y-auto border-t border-line/70 p-2.5">
        {chats.map((chat) => {
          const checked = chosen.includes(chat.id);
          return (
            <li key={chat.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggle(chat.id)}
                className="flex w-full items-center gap-3 rounded-[1.125rem] px-3 py-2 text-start outline-none transition-colors hover:bg-fg/5 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar name={chat.name} src={chat.avatar} size="md" />
                <span dir="auto" className="min-w-0 flex-1 truncate text-start text-[0.9375rem] font-semibold">
                  {chat.name}
                </span>
                <span
                  aria-hidden="true"
                  className={cn("grid size-5 shrink-0 place-items-center rounded-full transition-colors", checked ? "bg-action text-white" : "ring-2 ring-line-strong ring-inset")}
                >
                  {checked && <Check className="size-3.5" strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
        {chats.length === 0 && <li className="px-3 py-8 text-center text-sm text-fg-muted">{t("chat.list.noMatch", { query: search.trim() })}</li>}
      </ul>
      <div className="flex justify-end border-t border-line/70 p-4">
        <Button
          disabled={chosen.length === 0}
          loading={forward.isPending}
          onClick={() => forward.mutate({ message, to: chosen }, { onSuccess: onClose })}
        >
          <SendHorizontal className="size-4 rtl:-scale-x-100" aria-hidden="true" />
          {chosen.length > 0 ? t("chat.forward.send", { count: chosen.length }) : t("chat.forward.choose")}
        </Button>
      </div>
    </>
  );
}
