import { useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowRight, Loader2, UserRoundSearch, Users, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { createConversation } from "../../api/conversations";
import { searchUsers } from "../../api/users";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { upsertConversation } from "../../hooks/useConversations";
import { getErrorMessage } from "../../lib/errors";
import type { PublicUser } from "../../types/user";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { NewGroupForm } from "./NewGroupForm";
import { Avatar } from "../ui/Avatar";
import { dialogContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { SearchInput } from "../ui/SearchInput";
import { Skeleton } from "../ui/Skeleton";

interface NewChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewChatDialog({ open, onOpenChange }: NewChatDialogProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState(false);
  const canCreateGroup = useAuthStore(selectCan("groups.create"));
  const term = useDebouncedValue(search.trim(), 250);
  const ready = term.length >= 2;

  const results = useQuery({
    queryKey: ["users", term],
    queryFn: ({ signal }) => searchUsers(term, signal),
    enabled: open && ready,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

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

  const people = ready ? results.data : undefined;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[10vh] max-h-[80vh] max-w-md`}>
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
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div>
              <Dialog.Title className={dialogTitle}>{t("chat.newChat.title")}</Dialog.Title>
              <Dialog.Description className={dialogDescription}>{t("chat.newChat.description")}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" />
            </Dialog.Close>
          </div>

          <div className="px-6 pt-5 pb-4">
            <SearchInput value={search} onChange={setSearch} label={t("chat.newChat.search")} autoFocus />
            <button
              type="button"
              disabled={!canCreateGroup}
              onClick={() => setGroup(true)}
              className="mt-3 flex w-full items-center gap-3 rounded-[1.125rem] px-3 py-2 text-start outline-none transition-colors hover:bg-fg/5 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-70"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-fg">
                <Users className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[0.9375rem] font-semibold">{t("chat.groups.new")}</span>
                <span className="block text-xs text-fg-subtle">{t(canCreateGroup ? "chat.groups.newHint" : "chat.groups.notAllowed")}</span>
              </span>
            </button>
          </div>

          <div className="scrollbar-thin min-h-44 overflow-y-auto border-t border-line/70 p-2.5" aria-live="polite">
            {!ready ? (
              <Hint>{t("chat.newChat.minChars")}</Hint>
            ) : results.isPending ? (
              <ResultsSkeleton />
            ) : results.isError ? (
              <Hint>{getErrorMessage(results.error, t("chat.newChat.searchFailed"))}</Hint>
            ) : people && people.length > 0 ? (
              <ul className="space-y-1">
                {people.map((person) => (
                  <li key={person.id}>
                    <button
                      type="button"
                      onClick={() => start.mutate(person)}
                      disabled={start.isPending}
                      className="group flex w-full items-center gap-3 rounded-[1.125rem] px-3 py-2.5 text-start outline-none transition-colors hover:bg-fg/5 focus-visible:bg-fg/5 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    >
                      <Avatar name={person.name} src={person.avatar} online={person.is_online} size="lg" />
                      <span className="min-w-0 flex-1">
                        <span dir="auto" className="block truncate text-[0.9375rem] font-semibold">
                          {person.name}
                        </span>
                        <span dir="auto" className="block truncate text-xs text-fg-subtle">
                          {person.status_text}
                        </span>
                      </span>
                      {start.isPending && start.variables?.id === person.id ? (
                        <Loader2 className="size-4 animate-spin text-fg-subtle" aria-label={t("chat.newChat.opening")} />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="bg-action grid size-8 shrink-0 -translate-x-1 place-items-center rounded-full text-white opacity-0 shadow-glow transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 rtl:translate-x-1"
                        >
                          <ArrowRight className="size-4 rtl:rotate-180" />
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Hint>
                {t("chat.newChat.noMatch", { query: term })}
                <br />
                {t("chat.newChat.noMatchHint")}
              </Hint>
            )}
          </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-soft-fg">
        <UserRoundSearch className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm text-fg-muted">{children}</p>
    </div>
  );
}

function ResultsSkeleton() {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("chat.newChat.searching")} className="space-y-1">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3 px-3 py-2.5">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </li>
      ))}
    </ul>
  );
}
