import { useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePolls } from "../../hooks/usePolls";
import { formatNumber } from "../../lib/utils";
import type { Message } from "../../types/message";
import { CheckMark } from "../ui/CheckMark";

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
  const link =
    "rounded-sm font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

  return (
    <div className="w-72 max-w-full">
      <p dir="auto" className="pt-0.5 text-[0.9375rem] leading-snug font-medium break-words">
        {message.body}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-fg-muted">
        <ChartNoAxesColumn className="size-3.5" aria-hidden="true" />
        {[t(poll.is_closed ? "polls.closed" : poll.multiple ? "polls.chooseSeveral" : "polls.chooseOne"), poll.anonymous && t("polls.anonymous")].filter(Boolean).join(" · ")}
      </p>
      <ul role={poll.multiple ? "group" : "radiogroup"} aria-label={message.body ?? undefined} className="-mx-1.5 mt-1.5">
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
                className="grid min-h-11 w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 rounded-lg px-1.5 py-2 text-start text-[0.9375rem] leading-snug outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring enabled:hover:bg-fg/5 disabled:cursor-default"
              >
                <CheckMark checked={option.is_mine} square={poll.multiple} />
                <bdi className="break-words">{option.text}</bdi>
                <span className="text-[0.8125rem] text-fg-muted tabular-nums">{formatNumber(option.votes)}</span>
                <span aria-hidden="true" className="col-span-2 col-start-2 h-1.5 overflow-hidden rounded-full bg-fg/10">
                  <span className="block h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${share * 100}%` }} />
                </span>
              </button>
              {details && option.people.length > 0 && (
                <ul className="flex flex-wrap gap-x-2.5 gap-y-0.5 ps-9 pe-1.5 pb-1.5 text-xs text-fg-muted">
                  {option.people.map((person) => (
                    <li key={person.id} className="max-w-full truncate">
                      <bdi>{person.name}</bdi>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-fg-muted">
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
