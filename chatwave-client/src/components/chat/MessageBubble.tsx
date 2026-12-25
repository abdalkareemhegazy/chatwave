import { useState, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import toast from "react-hot-toast";
import { CircleAlert, Copy, Mic, MoreHorizontal, Pencil, Reply, RotateCcw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatLocale } from "../../i18n";
import { cn, formatNumber, formatTime } from "../../lib/utils";
import type { PendingMessage } from "../../stores/outboxStore";
import type { Message, MessageReaction, MessageStatus, ReplyTo } from "../../types/message";
import { IconButton } from "../ui/IconButton";
import { menuContent, menuItem, menuItemDanger, menuSeparator } from "../ui/menuStyles";
import { MessageStatusIcon } from "./MessageStatusIcon";
import { MessageText } from "./MessageText";
import { ReactionPicker } from "./ReactionPicker";
import { VoiceMessage } from "./VoiceMessage";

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
  /** False when messages can't be sent here (a block): no replying or reacting either. */
  canInteract: boolean;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  /** Your reaction: an emoji, or null to take it back. */
  onReact: (message: Message, emoji: string | null) => void;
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
  canInteract,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onQuoteClick,
}: MessageBubbleProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const canEdit = mine && message.type === "text";
  const voice = message.type === "audio" ? (message.media?.[0] ?? null) : null;
  // Text to copy: what was written, or what was said.
  const copyable = message.body || voice?.transcript?.text || null;
  const reactions = message.reactions ?? [];
  const myReaction = reactions.find((reaction) => reaction.users.some((user) => user.id === meId))?.emoji ?? null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyable ?? "");
      toast.success(t("chat.bubble.copied"));
    } catch {
      toast.error(t("chat.bubble.copyFailed"));
    }
  };

  const meta = (
    <>
      {message.is_edited && <span>{t("chat.bubble.edited")} · </span>}
      <time dateTime={message.created_at}>{formatTime(message.created_at)}</time>
      {status && <MessageStatusIcon status={status} onBubble className="ms-1 align-[-0.2em]" />}
    </>
  );

  // React, reply and "more": a small pill beside the bubble, shown on hover, focus or tap.
  const actions = (
    <div
      className={cn(
        "flex shrink-0 scale-90 items-center self-center rounded-full bg-surface/85 p-0.5 opacity-0 shadow-soft ring-1 ring-line backdrop-blur-md transition-[opacity,transform] duration-200",
        "group-hover:scale-100 group-hover:opacity-100 group-focus-within:scale-100 group-focus-within:opacity-100",
        (menuOpen || pickerOpen) && "scale-100 opacity-100",
        mine && "flex-row-reverse",
      )}
    >
      {canInteract && (
        <>
          <ReactionPicker
            current={myReaction}
            onPick={(emoji) => onReact(message, emoji)}
            onOpenChange={setPickerOpen}
            align={mine ? "end" : "start"}
          />
          <IconButton icon={Reply} label={t("chat.bubble.reply")} size="sm" className="rtl:[&_svg]:-scale-x-100" onClick={() => onReply(message)} />
        </>
      )}
      <DropdownMenu.Root onOpenChange={setMenuOpen}>
        <DropdownMenu.Trigger asChild>
          <IconButton icon={MoreHorizontal} label={t("chat.bubble.more")} size="sm" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content side="top" align={mine ? "end" : "start"} sideOffset={6} className={menuContent}>
            {canInteract && (
              <DropdownMenu.Item className={menuItem} onSelect={() => onReply(message)}>
                <Reply aria-hidden="true" className="rtl:-scale-x-100" />
                {t("chat.bubble.reply")}
              </DropdownMenu.Item>
            )}
            {copyable && (
              <DropdownMenu.Item className={menuItem} onSelect={() => void copy()}>
                <Copy aria-hidden="true" />
                {t("chat.bubble.copy")}
              </DropdownMenu.Item>
            )}
            {canEdit && (
              <DropdownMenu.Item className={menuItem} onSelect={() => onEdit(message)}>
                <Pencil aria-hidden="true" />
                {t("chat.bubble.edit")}
              </DropdownMenu.Item>
            )}
            {mine && (
              <>
                {(canInteract || copyable) && <DropdownMenu.Separator className={menuSeparator} />}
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

  // A received voice message from someone else, with a block in place, has nothing to offer.
  const hasActions = canInteract || mine || Boolean(copyable);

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
          meta={meta}
          voice={message.type === "audio" ? <VoiceMessage media={voice} message={message} mine={mine} meta={meta} /> : undefined}
        />
        {reactions.length > 0 && (
          <Reactions reactions={reactions} meId={meId} mine={mine} disabled={!canInteract} onToggle={(emoji) => onReact(message, emoji)} />
        )}
      </div>
      {hasActions && actions}
    </div>
  );
}

/**
 * The emoji under a message, each with how many people chose it. Yours is highlighted;
 * selecting one reacts with it too (or takes yours back).
 */
function Reactions({
  reactions,
  meId,
  mine,
  disabled,
  onToggle,
}: {
  reactions: MessageReaction[];
  meId?: number;
  mine: boolean;
  disabled: boolean;
  onToggle: (emoji: string | null) => void;
}) {
  const { t } = useTranslation();
  const names = new Intl.ListFormat(formatLocale(), { type: "conjunction" });

  return (
    <div className={cn("relative z-[1] -mt-1.5 flex flex-wrap gap-1 px-2", mine && "justify-end")}>
      {reactions.map((reaction) => {
        const reacted = reaction.users.some((user) => user.id === meId);
        const who = names.format(reaction.users.map((user) => (user.id === meId ? t("chat.bubble.you") : user.name)));
        return (
          <button
            key={reaction.emoji}
            type="button"
            disabled={disabled}
            aria-pressed={reacted}
            aria-label={t("chat.reactions.by", { emoji: reaction.emoji, names: who })}
            title={who}
            onClick={() => onToggle(reacted ? null : reaction.emoji)}
            className={cn(
              "inline-flex h-7 animate-pop items-center gap-1 rounded-full px-2 text-[0.9375rem] leading-none shadow-soft ring-1 outline-none transition-[background-color,box-shadow,transform] duration-150",
              "focus-visible:ring-2 focus-visible:ring-ring enabled:hover:-translate-y-px enabled:active:scale-95 disabled:cursor-default",
              reacted ? "bg-primary-soft text-primary-soft-fg ring-primary/45" : "bg-surface text-fg-muted ring-line enabled:hover:ring-line-strong",
            )}
          >
            <span aria-hidden="true">{reaction.emoji}</span>
            {reaction.count > 1 && <span className="text-xs font-bold tabular-nums">{formatNumber(reaction.count)}</span>}
          </button>
        );
      })}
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
  const meta = failed ? (
    <CircleAlert className="inline size-3.5 align-[-0.2em]" aria-label={t("status.failed")} />
  ) : (
    <MessageStatusIcon status="sending" onBubble className="align-[-0.2em]" />
  );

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
          meta={meta}
          voice={pending.voice ? <VoiceMessage local={pending.voice} mine meta={meta} /> : undefined}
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
  voice,
  onQuoteClick,
}: Position & {
  body: string;
  reply: ReplyTo | null;
  meId?: number;
  meta: ReactNode;
  /** A voice message's player, in place of text (it shows the time itself). */
  voice?: ReactNode;
  onQuoteClick: (messageId: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "min-w-0 rounded-[1.375rem] px-4 py-2.5",
        voice && "px-3",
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
          {reply.type === "audio" ? (
            <span className="flex items-center gap-1.5 opacity-85">
              <Mic className="size-3.5 shrink-0" aria-hidden="true" />
              {t("chat.voice.label")}
            </span>
          ) : (
            <span dir="auto" className="line-clamp-2 opacity-85">
              {reply.body}
            </span>
          )}
        </button>
      )}
      {voice ?? (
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
      )}
    </div>
  );
}
