import { useState, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import toast from "react-hot-toast";
import { CircleAlert, Copy, MoreHorizontal, Pencil, Reply, RotateCcw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn, formatTime } from "../../lib/utils";
import type { PendingMessage } from "../../stores/outboxStore";
import type { Message, MessageStatus, ReplyTo } from "../../types/message";
import { IconButton } from "../ui/IconButton";
import { menuContent, menuItem, menuItemDanger, menuSeparator } from "../ui/menuStyles";
import { MessageStatusIcon } from "./MessageStatusIcon";
import { MessageText } from "./MessageText";

interface Position {
  mine: boolean;
  /** First/last of a run of messages from the same person, for spacing and bubble shape. */
  first: boolean;
  last: boolean;
}

interface MessageBubbleProps extends Position {
  message: Message;
  /** Ticks on your own messages (null where status isn't shown). */
  status: MessageStatus | null;
  meId?: number;
  showSender: boolean;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onQuoteClick: (messageId: number) => void;
}

const bubbleWidth = "max-w-[min(85%,40rem)] md:max-w-[min(72%,40rem)]";

export function MessageBubble({
  message,
  status,
  meId,
  mine,
  first,
  last,
  showSender,
  onReply,
  onEdit,
  onDelete,
  onQuoteClick,
}: MessageBubbleProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const canEdit = mine && message.type === "text";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.body ?? "");
      toast.success(t("chat.bubble.copied"));
    } catch {
      toast.error(t("chat.bubble.copyFailed"));
    }
  };

  // Reply and "more": a small pill beside the bubble, shown on hover, focus or tap.
  const actions = (
    <div
      className={cn(
        "flex shrink-0 scale-90 items-center self-center rounded-full bg-surface/85 p-0.5 opacity-0 shadow-soft ring-1 ring-line backdrop-blur-md transition-[opacity,transform] duration-200",
        "group-hover:scale-100 group-hover:opacity-100 group-focus-within:scale-100 group-focus-within:opacity-100",
        menuOpen && "scale-100 opacity-100",
        mine && "flex-row-reverse",
      )}
    >
      <IconButton icon={Reply} label={t("chat.bubble.reply")} size="sm" className="rtl:[&_svg]:-scale-x-100" onClick={() => onReply(message)} />
      <DropdownMenu.Root onOpenChange={setMenuOpen}>
        <DropdownMenu.Trigger asChild>
          <IconButton icon={MoreHorizontal} label={t("chat.bubble.more")} size="sm" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content side="top" align={mine ? "end" : "start"} sideOffset={6} className={menuContent}>
            <DropdownMenu.Item className={menuItem} onSelect={() => onReply(message)}>
              <Reply aria-hidden="true" className="rtl:-scale-x-100" />
              {t("chat.bubble.reply")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItem} onSelect={() => void copy()}>
              <Copy aria-hidden="true" />
              {t("chat.bubble.copy")}
            </DropdownMenu.Item>
            {canEdit && (
              <DropdownMenu.Item className={menuItem} onSelect={() => onEdit(message)}>
                <Pencil aria-hidden="true" />
                {t("chat.bubble.edit")}
              </DropdownMenu.Item>
            )}
            {mine && (
              <>
                <DropdownMenu.Separator className={menuSeparator} />
                <DropdownMenu.Item className={cn(menuItem, menuItemDanger)} onSelect={() => onDelete(message)}>
                  <Trash2 aria-hidden="true" />
                  {t("chat.bubble.delete")}
                </DropdownMenu.Item>
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );

  return (
    // tabIndex lets a tap on touch screens reveal the actions (via focus-within).
    <div
      id={`message-${message.id}`}
      tabIndex={-1}
      className={cn(
        "group flex items-end gap-1.5 rounded-3xl outline-none",
        mine ? "flex-row-reverse" : "flex-row",
        first ? "mt-3.5" : "mt-[3px]",
      )}
    >
      <div className={cn("flex min-w-0 flex-col", bubbleWidth, mine ? "items-end" : "items-start")}>
        {showSender && first && (
          <span dir="auto" className="mb-1 px-3.5 text-xs font-semibold text-fg-subtle">
            {message.sender.name}
          </span>
        )}
        <Bubble
          mine={mine}
          first={first}
          last={last}
          body={message.body ?? ""}
          reply={message.reply_to ?? null}
          meId={meId}
          onQuoteClick={onQuoteClick}
          meta={
            <>
              {message.is_edited && <span>{t("chat.bubble.edited")} · </span>}
              <time dateTime={message.created_at}>{formatTime(message.created_at)}</time>
              {status && <MessageStatusIcon status={status} onBubble className="ms-1 align-[-0.2em]" />}
            </>
          }
        />
        {message.reactions && message.reactions.length > 0 && (
          <div className={cn("-mt-1.5 flex flex-wrap gap-1 px-2", mine && "justify-end")}>
            {message.reactions.map((reaction) => (
              <span
                key={reaction.emoji}
                title={reaction.users.map((u) => u.name).join(", ")}
                className="rounded-full bg-surface px-2 py-0.5 text-xs shadow-soft ring-1 ring-line"
              >
                {reaction.emoji} {reaction.count > 1 && <span className="font-semibold text-fg-muted">{reaction.count}</span>}
              </span>
            ))}
          </div>
        )}
      </div>
      {actions}
    </div>
  );
}

/** An own message still being sent, or one that failed. */
export function PendingBubble({
  pending,
  meId,
  first,
  onRetry,
  onDiscard,
  onQuoteClick,
}: {
  pending: PendingMessage;
  meId?: number;
  first: boolean;
  onRetry: (pending: PendingMessage) => void;
  onDiscard: (pending: PendingMessage) => void;
  onQuoteClick: (messageId: number) => void;
}) {
  const { t } = useTranslation();
  const failed = pending.status === "failed";

  return (
    <div className={cn("flex flex-col items-end", first ? "mt-3.5" : "mt-[3px]")}>
      {/* It grows out of the corner nearest the message box. */}
      <div className={cn("flex origin-bottom-right animate-bubble-in flex-col items-end rtl:origin-bottom-left", bubbleWidth, !failed && "opacity-80")}>
        <Bubble
          mine
          first={first}
          last
          body={pending.body}
          reply={pending.replyTo}
          meId={meId}
          onQuoteClick={onQuoteClick}
          meta={
            failed ? (
              <CircleAlert className="inline size-3.5 align-[-0.2em]" aria-label={t("status.failed")} />
            ) : (
              <MessageStatusIcon status="sending" onBubble className="align-[-0.2em]" />
            )
          }
        />
      </div>
      {failed && (
        <p className="mt-1.5 flex items-center gap-2 rounded-full bg-danger-soft px-3 py-1 text-xs font-medium text-danger">
          {t("chat.bubble.notSent")}
          <button
            type="button"
            onClick={() => onRetry(pending)}
            className="inline-flex items-center gap-1 font-bold hover:underline"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            {t("chat.bubble.retry")}
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => onDiscard(pending)} className="font-bold hover:underline">
            {t("chat.bubble.discard")}
          </button>
        </p>
      )}
    </div>
  );
}

function Bubble({
  mine,
  first,
  last,
  body,
  reply,
  meId,
  meta,
  onQuoteClick,
}: Position & {
  body: string;
  reply: ReplyTo | null;
  meId?: number;
  meta: ReactNode;
  onQuoteClick: (messageId: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "min-w-0 rounded-[1.375rem] px-4 py-2.5",
        mine ? "bubble-out" : "bg-bubble-in text-bubble-in-fg shadow-soft ring-1 ring-line",
        // Inside a run, the corners on the sender's side tighten; the last one gets a tail.
        mine && !first && "rounded-se-lg",
        mine && !last && "rounded-ee-lg",
        mine && last && "rounded-ee-[0.4rem]",
        !mine && !first && "rounded-ss-lg",
        !mine && !last && "rounded-es-lg",
        !mine && last && "rounded-es-[0.4rem]",
      )}
    >
      {reply && (
        <button
          type="button"
          onClick={() => onQuoteClick(reply.id)}
          className={cn(
            "mb-1.5 block w-full min-w-40 rounded-xl border-s-[3px] px-2.5 py-1.5 text-start text-[0.8125rem] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            mine ? "border-white/75 bg-white/15 hover:bg-white/22" : "border-primary bg-primary-soft hover:bg-primary/15",
          )}
        >
          <span className={cn("block font-bold", mine ? "text-bubble-out-fg" : "text-primary")}>
            {reply.sender.id === meId ? t("chat.bubble.you") : reply.sender.name}
          </span>
          <span dir="auto" className="line-clamp-2 opacity-85">
            {reply.body}
          </span>
        </button>
      )}
      <p dir="auto" className="text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap">
        <MessageText text={body} />
        <span
          className={cn(
            "float-end ms-3 mt-[0.45rem] text-[0.6875rem] leading-none font-medium select-none",
            mine ? "text-bubble-out-fg/95" : "text-fg-subtle",
          )}
        >
          {/* Isolated so a time inside right-to-left text doesn't read "AM 9:11". */}
          <span dir="auto">{meta}</span>
        </span>
      </p>
    </div>
  );
}
