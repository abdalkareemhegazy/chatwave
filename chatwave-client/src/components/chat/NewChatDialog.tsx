import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Loader2, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { createConversation } from "../../api/conversations";
import { upsertConversation } from "../../hooks/useConversations";
import { usePeople } from "../../hooks/usePeople";
import { getErrorMessage } from "../../lib/errors";
import { selectCan, useAuthStore } from "../../stores/authStore";
import type { PublicUser } from "../../types/user";
import { DialogHeader } from "../ui/DialogHeader";
import { listLabel, listRow } from "../ui/listStyles";
import { Modal } from "../ui/Modal";
import { SearchInput } from "../ui/SearchInput";
import { Skeleton } from "../ui/Skeleton";
import { NewGroupForm } from "./NewGroupForm";
import { PersonRow } from "./PersonRow";

interface NewChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Start a chat with someone you know, or anyone found by name, email or phone. Or a group. */
export function NewChatDialog({ open, onOpenChange }: NewChatDialogProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState(false);
  const canCreateGroup = useAuthStore(selectCan("groups.create"));
  const { term, searching, results, people } = usePeople(search, open);

  const close = () => {
    onOpenChange(false);
    setSearch("");
    setGroup(false);
  };

  const start = useMutation({
    mutationFn: (person: PublicUser) => createConversation(person.id),
    onSuccess: (conversation) => {
      upsertConversation(queryClient, conversation);
      close();
      navigate(`/chat/${conversation.id}`);
    },
    onError: (error) => toast.error(getErrorMessage(error, t("chat.newChat.startFailed"))),
  });

  return (
    <Modal open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())} className="top-[10vh] h-[min(80vh,40rem)] max-w-md">
      {group ? (
        <NewGroupForm
          onBack={() => setGroup(false)}
          onCreated={(conversation) => {
            close();
            navigate(`/chat/${conversation.id}`);
          }}
        />
      ) : (
        <>
          <DialogHeader title={t("chat.newChat.title")} />
          <div className="px-5 pb-3">
            <SearchInput value={search} onChange={setSearch} label={t("chat.newChat.search")} />
          </div>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3" aria-live="polite">
            {!search.trim() && (
              <button type="button" disabled={!canCreateGroup} onClick={() => setGroup(true)} className={listRow}>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-fg">
                  <Users className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[0.9375rem] leading-snug">{t("chat.groups.new")}</span>
                  <span className="block text-[0.8125rem] leading-snug text-fg-subtle">{t(canCreateGroup ? "chat.groups.newHint" : "chat.groups.notAllowed")}</span>
                </span>
              </button>
            )}
            {searching && results.isPending ? (
              <ResultsSkeleton />
            ) : searching && results.isError ? (
              <Hint>{getErrorMessage(results.error, t("chat.newChat.searchFailed"))}</Hint>
            ) : people.length > 0 ? (
              <>
                {!searching && <h3 className={`${listLabel} px-3 pt-4 pb-1.5`}>{t("chat.newChat.known")}</h3>}
                <ul>
                  {people.map((person) => (
                    <li key={person.id}>
                      <PersonRow person={person} onClick={() => start.mutate(person)} disabled={start.isPending}>
                        {start.isPending && start.variables?.id === person.id && (
                          <Loader2 className="size-4 animate-spin text-fg-subtle" aria-label={t("chat.newChat.opening")} />
                        )}
                      </PersonRow>
                    </li>
                  ))}
                </ul>
              </>
            ) : searching ? (
              <Hint>
                <span className="block text-fg">{t("chat.newChat.noMatch", { query: term })}</span>
                {t("chat.newChat.noMatchHint")}
              </Hint>
            ) : (
              <Hint>{t("chat.newChat.minChars")}</Hint>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

const Hint = ({ children }: { children: ReactNode }) => (
  <p className="mx-auto max-w-sm px-4 py-10 text-center text-[0.9375rem] leading-relaxed text-pretty text-fg-muted">{children}</p>
);

function ResultsSkeleton() {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("chat.newChat.searching")}>
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3.5 px-3 py-2">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </li>
      ))}
    </ul>
  );
}
