import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchUsers } from "../api/users";
import { useConversations } from "./useConversations";
import { useDebouncedValue } from "./useDebouncedValue";

/**
 * People to choose from: those you chat with (the most recent first), or, once two letters
 * are typed, anyone found by name, email or phone.
 */
export function usePeople(search: string, enabled = true) {
  const { data: conversations } = useConversations();
  const term = useDebouncedValue(search.trim(), 250);
  const searching = term.length >= 2;
  const results = useQuery({
    queryKey: ["users", term],
    queryFn: ({ signal }) => searchUsers(term, signal),
    enabled: enabled && searching,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const known = useMemo(() => {
    const typed = search.trim().toLowerCase();
    return (conversations ?? [])
      .flatMap((c) => (c.participant && c.can_message ? [c.participant] : []))
      .filter((person) => person.name.toLowerCase().includes(typed));
  }, [conversations, search]);

  return { term, searching, results, people: searching ? (results.data ?? []) : known };
}
