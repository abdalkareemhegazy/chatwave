import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePeople } from "../../hooks/usePeople";
import { getErrorMessage } from "../../lib/errors";
import type { PublicUser } from "../../types/user";
import { Avatar } from "../ui/Avatar";
import { CheckMark } from "../ui/CheckMark";
import { SearchInput } from "../ui/SearchInput";
import { Skeleton } from "../ui/Skeleton";
import { PersonRow } from "./PersonRow";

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
  const [search, setSearch] = useState("");
  const { term, searching, results, people: found } = usePeople(search);
  const people = found.filter((person) => !exclude.includes(person.id));
  const isChosen = (person: PublicUser) => chosen.some((c) => c.id === person.id);
  const toggle = (person: PublicUser) => onChange(isChosen(person) ? chosen.filter((c) => c.id !== person.id) : [...chosen, person]);

  return (
    <>
      <div className="space-y-3 px-5 pb-3">
        <SearchInput value={search} onChange={setSearch} label={t("chat.newChat.search")} />
        {chosen.length > 0 && (
          <ul className="scrollbar-thin flex max-h-24 flex-wrap gap-1.5 overflow-y-auto" aria-label={t("chat.groups.chosen")}>
            {chosen.map((person) => (
              <li key={person.id} className="flex animate-pop items-center gap-1.5 rounded-full bg-surface-3 py-1 ps-1 pe-1 text-sm">
                <Avatar name={person.name} src={person.avatar} size="sm" className="[&>*]:size-6 [&>*]:text-[0.5625rem]" />
                <bdi className="max-w-36 truncate">{person.name}</bdi>
                <button
                  type="button"
                  onClick={() => toggle(person)}
                  aria-label={t("chat.groups.unchoose", { name: person.name })}
                  className="grid size-6 place-items-center rounded-full text-fg-muted outline-none hover:bg-fg/10 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ul className="scrollbar-thin min-h-44 flex-1 overflow-y-auto border-t border-line p-2">
        {people.map((person) => (
          <li key={person.id}>
            <PersonRow person={person} role="checkbox" aria-checked={isChosen(person)} aria-label={person.name} onClick={() => toggle(person)}>
              <CheckMark checked={isChosen(person)} />
            </PersonRow>
          </li>
        ))}
        {people.length === 0 && (
          <li className="px-4 py-8 text-center text-[0.9375rem] text-fg-muted">
            {searching && results.isPending ? (
              <Skeleton className="h-10 rounded-control" />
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
