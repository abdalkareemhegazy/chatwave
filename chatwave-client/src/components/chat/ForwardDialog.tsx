import { useMemo, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useConversations } from "../../hooks/useConversations";
import { useMessageActions } from "../../hooks/useMessageActions";
import { sortChats } from "../../lib/chatList";
import type { Message } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { CheckMark } from "../ui/CheckMark";
import { DialogHeader } from "../ui/DialogHeader";
import { listRow } from "../ui/listStyles";
import { Modal } from "../ui/Modal";
import { OneLine } from "../ui/OneLine";
import { SearchInput } from "../ui/SearchInput";
import { MessageSnippet } from "./MessageSnippet";

/** Same limit as the API. */
const MAX = 10;

/** Sends a message on to other chats. */
export function ForwardDialog({ message, onClose }: { message: Message | null; onClose: () => void }) {
  return (
    <Modal open={message !== null} onOpenChange={(open) => !open && onClose()} className="top-[10vh] max-h-[80vh] max-w-md">
      {message && <ForwardForm message={message} onClose={onClose} />}
    </Modal>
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
      <DialogHeader title={t("chat.forward.title")} />
      <div className="mx-5 mb-3 rounded-lg bg-surface-2 px-3.5 py-2.5 text-[0.9375rem] text-fg-muted">
        <MessageSnippet message={message} className="line-clamp-2" />
      </div>
      <div className="px-5 pb-3">
        <SearchInput value={search} onChange={setSearch} label={t("chat.list.search")} />
      </div>
      <ul className="scrollbar-thin min-h-44 flex-1 overflow-y-auto border-t border-line p-2">
        {chats.map((chat) => {
          const checked = chosen.includes(chat.id);
          return (
            <li key={chat.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggle(chat.id)}
                className={listRow}
              >
                <Avatar name={chat.name} src={chat.avatar} size="md" />
                <span className="min-w-0 flex-1">
                  <OneLine className="text-[0.9375rem]">{chat.name}</OneLine>
                </span>
                <CheckMark checked={checked} />
              </button>
            </li>
          );
        })}
        {chats.length === 0 && <li className="px-3 py-8 text-center text-[0.9375rem] text-fg-muted">{t("chat.list.noMatch", { query: search.trim() })}</li>}
      </ul>
      <div className="flex justify-end border-t border-line px-5 py-4">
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
