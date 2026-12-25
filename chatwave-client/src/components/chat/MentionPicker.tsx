import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { PublicUser } from "../../types/user";
import { Avatar } from "../ui/Avatar";

/** Who can be named with @, above the message box. The box itself handles the keys. */
export function MentionPicker({ id, people, active, allowed, onPick }: { id: string; people: PublicUser[]; active: number; allowed: boolean; onPick: (person: PublicUser) => void }) {
  const { t } = useTranslation();
  return (
    <div className="absolute inset-x-0 bottom-full z-20 mb-2 animate-pop overflow-hidden rounded-card bg-surface p-1.5 shadow-pop">
      {allowed ? (
        <ul id={id} role="listbox" aria-label={t("chat.groups.mention")} className="scrollbar-thin max-h-60 overflow-y-auto">
          {people.map((person, index) => (
            <li
              key={person.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              ref={(element) => {
                if (index === active) element?.scrollIntoView({ block: "nearest" });
              }}
              // Keeps the message box focused.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(person)}
              className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5", index === active ? "bg-fg/7" : "hover:bg-fg/4")}
            >
              <Avatar name={person.name} src={person.avatar} size="sm" />
              <bdi className="truncate text-[0.9375rem]">{person.name}</bdi>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-3 py-2 text-[0.9375rem] text-fg-muted">{t("chat.groups.mentionNotAllowed")}</p>
      )}
    </div>
  );
}
