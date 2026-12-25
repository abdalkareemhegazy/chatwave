import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { searchUsers } from "../../api/users";
import { useConversations } from "../../hooks/useConversations";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { getErrorMessage } from "../../lib/errors";
import { cn } from "../../lib/utils";
import type { PublicUser } from "../../types/user";
import { Avatar } from "../ui/Avatar";
import { SearchInput } from "../ui/SearchInput";
import { Skeleton } from "../ui/Skeleton";

/** Choose several people: those you chat with, or anyone found by name, email or phone. */
export function PeoplePicker({
  chosen,
  onChange,
  exclude = [],
}: {
  chosen: PublicUser[];
  onChange: (people: PublicUser[]) => void;
  /** People already in the group. */
  exclude?: number[];
}) {
  const { t } = useTranslation();
  const { data: conversations } = useConversations();
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search.trim(), 250);
  const searching = term.length >= 2;
  const results = useQuery({
    queryKey: ["users", term],
    queryFn: ({ signal }) => searchUsers(term, signal),
    enabled: searching,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const contacts = useMemo(
    () => (conversations ?? []).flatMap((c) => (c.participant && c.can_message ? [c.participant] : [])).filter((person) => person.name.toLowerCase().includes(search.trim().toLowerCase())),
    [conversations, search],
  );
  const people = (searching ? (results.data ?? []) : contacts).filter((person) => !exclude.includes(person.id));
  const isChosen = (person: PublicUser) => chosen.some((c) => c.id === person.id);
  const toggle = (person: PublicUser) => onChange(isChosen(person) ? chosen.filter((c) => c.id !== person.id) : [...chosen, person]);

  return (
    <>
      <div className="space-y-3 px-6 pt-4 pb-3">
        <SearchInput value={search} onChange={setSearch} label={t("chat.newChat.search")} autoFocus />
        {chosen.length > 0 && (
          <ul className="scrollbar-thin flex max-h-24 flex-wrap gap-1.5 overflow-y-auto" aria-label={t("chat.groups.chosen")}>
            {chosen.map((person) => (
              <li key={person.id} className="flex animate-pop items-center gap-1.5 rounded-full bg-primary-soft py-1 ps-1 pe-1.5 text-sm font-semibold text-primary-soft-fg">
                <Avatar name={person.name} src={person.avatar} size="sm" className="[&>*]:size-6 [&>*]:text-[0.5625rem]" />
                <bdi className="max-w-36 truncate">{person.name}</bdi>
                <button
                  type="button"
                  onClick={() => toggle(person)}
                  aria-label={t("chat.groups.unchoose", { name: person.name })}
                  className="grid size-5 place-items-center rounded-full outline-none hover:bg-fg/10 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ul className="scrollbar-thin min-h-44 flex-1 space-y-0.5 overflow-y-auto border-t border-line/70 p-2.5">
        {people.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={isChosen(person)}
              aria-label={person.name}
              onClick={() => toggle(person)}
              className="flex w-full items-center gap-3 rounded-[1.125rem] px-3 py-2 text-start outline-none transition-colors hover:bg-fg/5 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar name={person.name} src={person.avatar} online={person.is_online} size="md" />
              <span className="min-w-0 flex-1">
                <span dir="auto" className="block truncate text-start text-[0.9375rem] font-semibold">
                  {person.name}
                </span>
                <span dir="auto" className="block truncate text-start text-xs text-fg-subtle">
                  {person.status_text}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={cn("grid size-5 shrink-0 place-items-center rounded-full transition-colors", isChosen(person) ? "bg-action text-white" : "ring-2 ring-line-strong ring-inset")}
              >
                {isChosen(person) && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </button>
          </li>
        ))}
        {people.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-fg-muted">
            {searching && results.isPending ? (
              <Skeleton className="h-10 rounded-2xl" />
            ) : searching && results.isError ? (
              getErrorMessage(results.error, t("chat.newChat.searchFailed"))
            ) : searching ? (
              t("chat.newChat.noMatch", { query: term })
            ) : (
              t("chat.newChat.minChars")
            )}
          </li>
        )}
      </ul>
    </>
  );
}
