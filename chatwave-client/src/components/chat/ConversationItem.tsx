import { useState } from "react";
import { Link } from "react-router-dom";
import { AtSign, BellOff, Pin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isMuted } from "../../lib/chatList";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { cn, formatListTime, formatNumber } from "../../lib/utils";
import type { Conversation } from "../../types/conversation";
import { Avatar } from "../ui/Avatar";
import { ChatMenu } from "./ChatMenu";
import { useActivityText } from "./activity";
import { MessageSnippet } from "./MessageSnippet";
import { MessageStatusIcon } from "./MessageStatusIcon";

export function ConversationItem({ conversation, active }: { conversation: Conversation; active: boolean }) {
  const { t } = useTranslation();
  const meId = useAuthStore((s) => s.user?.id);
  const last = conversation.last_message;
  // The open conversation is being read right now, so don't badge it.
  const unread = active ? 0 : conversation.unread_count;
  const name = conversation.name ?? t("common.unknown");
  const mine = last?.sender.id === meId;
  const activity = useActivityText(conversation);
  const canOrganize = useAuthStore(selectCan("chats.organize"));
  const [menuOpen, setMenuOpen] = useState(false);
  const muted = isMuted(conversation);

  return (
    <li
      className="group/chat relative"
      onContextMenu={(event) => {
        if (!canOrganize) return;
        event.preventDefault();
        setMenuOpen(true);
      }}
    >
      <Link
        to={`/chat/${conversation.id}`}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center gap-3 rounded-[1.25rem] px-3 py-2.5 outline-none transition-[background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-ring",
          active ? "bg-primary-soft shadow-[inset_0_0_0_1px_rgb(106_68_245/0.14)]" : "hover:bg-fg/5",
        )}
      >
        {/* The open chat: a short bar on its start edge, in the action gradient. */}
        {active && <span aria-hidden="true" className="bg-action absolute start-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-e-full" />}
        <Avatar name={name} src={conversation.avatar} online={conversation.is_online} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p dir="auto" className={cn("truncate text-[0.9375rem] text-fg", unread ? "font-bold" : "font-semibold")}>
              {name}
            </p>
            {last && (
              <time
                dateTime={last.created_at}
                className={cn("shrink-0 text-xs", unread ? "font-bold text-primary" : "font-medium text-fg-subtle")}
              >
                {formatListTime(last.created_at)}
              </time>
            )}
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-3">
            <p className={cn("flex min-w-0 items-center gap-1 text-sm", unread ? "font-medium text-fg" : "text-fg-muted", !last && "text-fg-subtle italic")}>
              {activity ? (
                <span className="truncate font-semibold text-success">{activity}</span>
              ) : last ? (
                <>
                  {/* Your own last message: its ticks, or "You:" where status isn't shown. */}
                  {mine && last.type !== "system" && last.type !== "call" && (last.status ? <MessageStatusIcon status={last.status} /> : <span className="shrink-0 text-fg-subtle">{t("chat.item.you")}</span>)}
                  {/* Who said it, in a group. */}
                  {!mine && conversation.type === "group" && last.type !== "system" && <bdi className="shrink-0 text-fg-subtle">{last.sender.name.split(" ")[0]}:</bdi>}
                  <MessageSnippet message={last} />
                </>
              ) : (
                t("chat.item.noMessages")
              )}
            </p>
            <span className="flex shrink-0 items-center gap-1.5 text-fg-subtle transition-[padding] [@media(hover:hover)]:group-hover/chat:pe-8">
              {muted && <BellOff className="size-3.5" aria-label={t("chat.organize.muted")} />}
              {conversation.pinned_at && <Pin className="size-3.5" aria-label={t("chat.organize.pinned")} />}
              {unread > 0 && conversation.is_mentioned && (
                <span className="bg-action grid size-[1.375rem] place-items-center rounded-full text-white">
                  <AtSign className="size-3.5" aria-label={t("chat.groups.mentioned")} />
                </span>
              )}
              {unread > 0 && (
                <span
                  className={cn(
                    "grid h-[1.375rem] min-w-[1.375rem] place-items-center rounded-full px-1.5 text-[0.6875rem] leading-none font-bold",
                    muted ? "bg-fg/12 text-fg-muted" : "bg-action text-white shadow-glow",
                  )}
                >
                  {unread > 99 ? `${formatNumber(99)}+` : formatNumber(unread)}
                  <span className="sr-only"> {t("chat.item.unread")}</span>
                </span>
              )}
            </span>
          </div>
        </div>
      </Link>
      {canOrganize && (
        // Touch screens open it by holding the chat.
        <div
          className={cn(
            "absolute end-2.5 bottom-2 opacity-0 transition-opacity group-hover/chat:opacity-100 focus-within:opacity-100 [@media(hover:none)]:pointer-events-none",
            menuOpen && "opacity-100",
          )}
        >
          <ChatMenu conversation={conversation} open={menuOpen} onOpenChange={setMenuOpen} />
        </div>
      )}
    </li>
  );
}
