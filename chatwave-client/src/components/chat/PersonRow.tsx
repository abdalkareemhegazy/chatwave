import type { ComponentProps, ReactNode } from "react";
import type { PublicUser } from "../../types/user";
import { Avatar } from "../ui/Avatar";
import { listRow } from "../ui/listStyles";
import { OneLine } from "../ui/OneLine";

/** Someone in a list you choose from. What's inside it goes at the end. */
export function PersonRow({ person, children, ...props }: { person: PublicUser; children?: ReactNode } & Omit<ComponentProps<"button">, "type" | "className">) {
  return (
    <button type="button" className={listRow} {...props}>
      <Avatar name={person.name} src={person.avatar} online={person.is_online} size="md" />
      <PersonName person={person} />
      {children}
    </button>
  );
}

/** Their name, and what they say about themselves. */
export function PersonName({ person, name = person.name }: { person: PublicUser; name?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <OneLine className="text-[0.9375rem] leading-snug text-fg">{name}</OneLine>
      {person.status_text && <OneLine className="text-[0.8125rem] leading-snug text-fg-subtle">{person.status_text}</OneLine>}
    </span>
  );
}
