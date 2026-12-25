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
          "flex items-center gap-3 rounded-card px-3 py-2.5 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          active ? "bg-surface-3/80" : "hover:bg-surface-2",
        )}
      >
        <Avatar name={name} src={conversation.avatar} online={conversation.is_online} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p dir="auto" className={cn("truncate text-base text-fg", unread ? "font-semibold" : "font-medium")}>
              {name}
            </p>
            {last && (
              <time
                dateTime={last.created_at}
                className={cn("shrink-0 text-xs", unread ? "font-medium text-primary" : "text-fg-subtle")}
              >
                {formatListTime(last.created_at)}
              </time>
            )}
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-3">
            <p className={cn("flex min-w-0 items-center gap-1 text-sm", unread ? "text-fg" : "text-fg-muted", !last && "text-fg-subtle")}>
              {activity ? (
                <span className="truncate text-success">{activity}</span>
              ) : last ? (
                <>
                  {/* Your own last message: its ticks, or "You:" where status isn't shown. */}
                  {mine && last.type !== "system" && last.type !== "call" && (last.status ? <MessageStatusIcon status={last.status} /> : <span className="shrink-0 text-fg-subtle">{t("chat.item.you")}</span>)}
                  {/* Who said it, in a group. */}
                  {!mine && conversation.type === "group" && last.type !== "system" && <span className="shrink-0 text-fg-subtle"><bdi>{last.sender.name.split(" ")[0]}</bdi>:</span>}
                  <MessageSnippet message={last} />
                </>
              ) : (
                t("chat.item.noMessages")
              )}
            </p>
            {/* Makes room for the menu's arrow whenever it shows. */}
            <span
              className={cn(
                "flex shrink-0 items-center gap-1.5 text-fg-subtle transition-[padding] group-has-[[aria-haspopup]:focus-visible]/chat:pe-8 [@media(hover:hover)]:group-hover/chat:pe-8",
                menuOpen && "pe-8",
              )}
            >
              {muted && <BellOff className="size-3.5" aria-label={t("chat.organize.muted")} />}
              {conversation.pinned_at && <Pin className="size-3.5" aria-label={t("chat.organize.pinned")} />}
              {unread > 0 && conversation.is_mentioned && (
                <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-fg">
                  <AtSign className="size-3" aria-label={t("chat.groups.mentioned")} />
                </span>
              )}
              {unread > 0 && (
                <span
                  className={cn(
                    "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs leading-none font-semibold",
                    muted ? "bg-fg/12 text-fg-muted" : "bg-primary text-primary-fg",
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
            "absolute end-2.5 bottom-2 opacity-0 transition-opacity group-hover/chat:opacity-100 has-[:focus-visible]:opacity-100 [@media(hover:none)]:pointer-events-none",
            menuOpen && "opacity-100",
          )}
        >
          <ChatMenu conversation={conversation} open={menuOpen} onOpenChange={setMenuOpen} />
        </div>
      )}
    </li>
  );
}
