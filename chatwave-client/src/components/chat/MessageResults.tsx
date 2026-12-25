import { Fragment } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { searchMessages } from "../../api/messages";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { getErrorMessage } from "../../lib/errors";
import { findTerm } from "../../lib/searchText";
import { formatListTime } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import { Button } from "../ui/Button";
import { MessageSnippet } from "./MessageSnippet";

/** How much text to show before the match. */
const LEAD = 28;

/** Messages found in all of your chats, by what was written or said. Each opens its chat there. */
export function MessageResults({ search, conversations }: { search: string; conversations: Conversation[] }) {
  const { t } = useTranslation();
  const term = useDebouncedValue(search, 300);
  const results = useInfiniteQuery({
    queryKey: ["message-search", term],
    queryFn: ({ pageParam, signal }) => searchMessages(term, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const messages = results.data?.pages.flatMap((page) => page.messages) ?? [];

  return (
    <section aria-label={t("chat.search.messages")} className="mt-3">
      <h3 className="flex items-center gap-2 px-3 pt-1 pb-1.5 text-[0.8125rem] font-medium text-fg-subtle">
        {t("chat.search.messages")}
        {results.isFetching && <Loader2 className="size-3 animate-spin" aria-label={t("chat.search.searching")} />}
      </h3>
      {results.isError ? (
        <p className="px-3 py-3 text-sm text-fg-muted">{getErrorMessage(results.error)}</p>
      ) : messages.length === 0 ? (
        !results.isPending && <p className="px-3 py-3 text-sm text-fg-muted">{t("chat.search.none", { query: term })}</p>
      ) : (
        <ul>
          {messages.map((message) => (
            <MessageResult key={message.id} message={message} term={term} chat={conversations.find((c) => c.id === message.conversation_id)} />
          ))}
        </ul>
      )}
      {results.hasNextPage && (
        <div className="px-3 pt-2">
          <Button variant="secondary" size="sm" className="w-full" loading={results.isFetchingNextPage} onClick={() => void results.fetchNextPage()}>
            {t("chat.search.more")}
          </Button>
        </div>
      )}
    </section>
  );
}

/** A message outside its chat; selecting it opens the chat there. */
export function MessageResult({
  message,
  term,
  chat,
  onOpen,
}: {
  message: Message;
  /** What to highlight. */
  term: string;
  chat: Conversation | undefined;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const meId = useAuthStore((s) => s.user?.id);
  const spoken = message.type === "audio";
  // By what was said, or written, or a file's name.
  const names = message.media?.filter((media) => media.kind === "file").map((media) => media.file_name) ?? [];
  const written = [message.body, ...names].filter((part): part is string => Boolean(part));
  const text = (spoken ? message.media?.[0]?.transcript?.text : (written.find((part) => findTerm(part, term)) ?? written[0])) ?? "";
  const sender = message.sender.id === meId ? t("chat.bubble.you") : message.sender.name.split(" ")[0];

  return (
    <li>
      <Link
        to={`/chat/${message.conversation_id}`}
        state={{ messageId: message.id }}
        onClick={onOpen}
        className="block rounded-card px-3 py-2.5 outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span dir="auto" className="truncate text-[0.9375rem] font-medium text-fg">
            {chat?.name ?? message.sender.name}
          </span>
          <time dateTime={message.created_at} className="shrink-0 text-xs text-fg-subtle">
            {formatListTime(message.created_at)}
          </time>
        </span>
        <span className="mt-0.5 flex items-start gap-1.5 text-sm text-fg-muted">
          {spoken && <Mic className="mt-0.5 size-3.5 shrink-0" aria-label={t("chat.voice.label")} />}
          <span dir="auto" className="line-clamp-2 min-w-0 break-words">
            <span className="text-fg-subtle"><bdi>{sender}</bdi>: </span>
            {text ? <Highlighted text={text} term={term} /> : <MessageSnippet message={message} />}
          </span>
        </span>
      </Link>
    </li>
  );
}

function Highlighted({ text, term }: { text: string; term: string }) {
  const match = findTerm(text, term);
  if (!match) return <Fragment>{text}</Fragment>;
  const [start, end] = match;
  // Start at a word near the match, so it's always on show.
  const from = start > LEAD ? Math.max(0, text.lastIndexOf(" ", start - LEAD) + 1) : 0;
  return (
    <>
      {from > 0 && "…"}
      {text.slice(from, start)}
      <mark className="rounded-sm bg-primary-soft font-medium text-primary-soft-fg">{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}
