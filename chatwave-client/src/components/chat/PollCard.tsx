import { useState } from "react";
import { ChartNoAxesColumn, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePolls } from "../../hooks/usePolls";
import { cn, formatNumber } from "../../lib/utils";
import type { Message } from "../../types/message";

/** A poll inside its bubble: tap an answer to vote, tap again to take it back. */
export function PollCard({ message, mine, canVote }: { message: Message; mine: boolean; canVote: boolean }) {
  const { t } = useTranslation();
  const { vote, close } = usePolls(message.conversation_id);
  const [details, setDetails] = useState(false);
  const { poll } = message;
  if (!poll) return null;

  const disabled = !canVote || poll.is_closed;
  const chosen = poll.options.filter((option) => option.is_mine).map((option) => option.id);
  const toggle = (id: number) => {
    const had = chosen.includes(id);
    const optionIds = poll.multiple ? (had ? chosen.filter((other) => other !== id) : [...chosen, id]) : had ? [] : [id];
    vote.mutate({ message, optionIds });
  };
  const quiet = mine ? "text-white/85" : "text-fg-muted";
  const link = cn("rounded font-bold underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-current", mine ? "text-white" : "text-primary");

  return (
    <div className="w-[min(18rem,66vw)]">
      <p dir="auto" className="text-[0.9375rem] leading-snug font-bold break-words">
        {message.body}
      </p>
      <p className={cn("mt-1 flex items-center gap-1.5 text-xs font-medium", quiet)}>
        <ChartNoAxesColumn className="size-3.5" aria-hidden="true" />
        {[t(poll.is_closed ? "polls.closed" : poll.multiple ? "polls.chooseSeveral" : "polls.chooseOne"), poll.anonymous && t("polls.anonymous")].filter(Boolean).join(" · ")}
      </p>
      <ul role={poll.multiple ? "group" : "radiogroup"} aria-label={message.body ?? undefined} className="mt-2.5 space-y-1.5">
        {poll.options.map((option) => {
          const share = poll.voters > 0 ? option.votes / poll.voters : 0;
          return (
            <li key={option.id}>
              <button
                type="button"
                role={poll.multiple ? "checkbox" : "radio"}
                aria-checked={option.is_mine}
                aria-label={`${option.text}, ${t("polls.votes", { count: option.votes })}`}
                disabled={disabled}
                onClick={() => toggle(option.id)}
                className={cn(
                  "relative flex min-h-11 w-full items-center gap-2.5 overflow-hidden rounded-xl px-3 py-2 text-start text-sm font-medium outline-none transition-colors focus-visible:ring-2 disabled:cursor-default",
                  mine ? "bg-white/14 focus-visible:ring-white enabled:hover:bg-white/20" : "bg-fg/5 focus-visible:ring-ring enabled:hover:bg-fg/8",
                )}
              >
                <span aria-hidden="true" className={cn("absolute inset-y-0 start-0 transition-[width] duration-500", mine ? "bg-white/22" : "bg-primary-soft")} style={{ width: `${share * 100}%` }} />
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative grid size-5 shrink-0 place-items-center",
                    poll.multiple ? "rounded-md" : "rounded-full",
                    option.is_mine ? (mine ? "bg-white text-primary" : "bg-action text-white") : cn("ring-2 ring-inset", mine ? "ring-white/60" : "ring-line-strong"),
                  )}
                >
                  {option.is_mine && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="relative min-w-0 flex-1 break-words">
                  <bdi>{option.text}</bdi>
                </span>
                <span className="relative shrink-0 text-xs font-bold tabular-nums">{formatNumber(option.votes)}</span>
              </button>
              {details && option.people.length > 0 && (
                <ul className="flex flex-wrap gap-1.5 px-1 pt-1.5 pb-1">
                  {option.people.map((person) => (
                    <li key={person.id} className={cn("flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", mine ? "bg-white/18" : "bg-fg/6")}>
                      <span dir="auto" className="truncate">
                        {person.name}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className={cn("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", quiet)}>
        <span>{t("polls.voters", { count: poll.voters })}</span>
        {!poll.anonymous && poll.voters > 0 && (
          <button type="button" aria-expanded={details} onClick={() => setDetails(!details)} className={link}>
            {t(details ? "polls.hideVotes" : "polls.showVotes")}
          </button>
        )}
        {mine && !poll.is_closed && (
          <button type="button" disabled={close.isPending} onClick={() => close.mutate(message)} className={link}>
            {t("polls.close")}
          </button>
        )}
      </p>
    </div>
  );
}
