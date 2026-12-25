import { useState, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import toast from "react-hot-toast";
import { CircleAlert, Copy, Forward, Info, MoreHorizontal, Pencil, Pin, PinOff, Reply, RotateCcw, Star, StarOff, Timer, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatLocale } from "../../i18n";
import { isEditable } from "../../lib/messages";
import { isFewEmoji, textDirection } from "../../lib/textDirection";
import { cn, formatNumber, formatTime } from "../../lib/utils";
import { useShallow } from "zustand/react/shallow";
import { useAuthStore } from "../../stores/authStore";
import { useOutboxStore, type PendingMessage } from "../../stores/outboxStore";
import type { Message, MessageReaction, MessageStatus, ReplyTo } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { IconButton } from "../ui/IconButton";
import { menuContent, menuItem, menuItemDanger, menuSeparator } from "../ui/menuStyles";
import { personColor } from "../ui/personColors";
import { FileRow, PendingFileRow } from "./media/FileRow";
import { MediaGrid, PendingMediaGrid } from "./media/MediaGrid";
import { visualMedia } from "./media/viewerItems";
import { MessageSnippet } from "./MessageSnippet";
import { MessageStatusIcon } from "./MessageStatusIcon";
import { MessageText } from "./MessageText";
import { PollCard } from "./PollCard";
import { ReactionPicker } from "./ReactionPicker";
import { VoiceMessage } from "./VoiceMessage";

interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  /** The first of a run of messages from the same person: it says who, and has the tail. */
  first: boolean;
  /** Ticks on your own messages (null where status isn't shown). */
  status: MessageStatus | null;
  meId?: number;
  showSender: boolean;
  /** False when messages can't be sent here (a block): no replying or reacting either. */
  canInteract: boolean;
  /** In a group you can react even where only admins write. */
  canReact: boolean;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  /** Your reaction: an emoji, or null to take it back. */
  onReact: (message: Message, emoji: string | null) => void;
  onQuoteClick: (messageId: number) => void;
  /** Forward, star, pin and message info. */
  onAction: (action: MessageAction, message: Message) => void;
  /** Opens a photo or video on the whole screen. */
  onOpenMedia: (mediaId: number) => void;
}

export type MessageAction = "forward" | "star" | "pin" | "info";

// Of the thread (a container), which can be narrow on a wide screen too.
const bubbleWidth = "max-w-[86%] @2xl:max-w-[min(70%,36rem)]";

export function MessageBubble({
  message,
  status,
  meId,
  mine,
  first,
  showSender,
  canInteract,
  canReact,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onQuoteClick,
  onAction,
  onOpenMedia,
}: MessageBubbleProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const canEdit = mine && isEditable(message);
  const visual = visualMedia(message);
  const files = (message.media ?? []).filter((media) => media.kind === "file");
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

  const can = useAuthStore(useShallow((s) => s.user?.permissions ?? []));
  const canDelete = mine || can.includes("chats.organize");
  // [action, icon, label], for what this role and message allow.
  const actionItems = (
    [
      ["forward", Forward, t("chat.actions.forward"), message.type !== "poll" && can.includes("messages.forward")],
      ["star", message.is_starred ? StarOff : Star, t(message.is_starred ? "chat.actions.unstar" : "chat.actions.star"), can.includes("messages.star")],
      ["pin", message.pinned_at ? PinOff : Pin, t(message.pinned_at ? "chat.actions.unpin" : "chat.actions.pin"), canInteract && can.includes("messages.pin")],
      ["info", Info, t("chat.messageInfo.title"), mine && can.includes("messages.status")],
    ] as const
  ).filter((item) => item[3]);

  const meta = (
    <>
      {message.pinned_at && <Pin className="size-3 fill-current" aria-label={t("chat.pins.title")} />}
      {message.is_starred && <Star className="size-3 fill-current" aria-label={t("chat.actions.starred")} />}
      {message.expires_at && <Timer className="size-3" aria-label={t("disappearing.title")} />}
      {message.is_edited && <span>{t("chat.bubble.edited")}</span>}
      <time dateTime={message.created_at}>{formatTime(message.created_at)}</time>
      {status && <MessageStatusIcon status={status} />}
    </>
  );

  // React, reply and "more": a small pill beside the bubble, shown on hover, focus or tap.
  // In a narrow thread there's no room beside it, so there it sits above.
  const actions = (
    <div
      className={cn(
        "shrink-0 self-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
        "@max-2xl:pointer-events-none @max-2xl:absolute @max-2xl:bottom-full @max-2xl:z-20 @max-2xl:pb-1 @max-2xl:group-hover:pointer-events-auto @max-2xl:group-focus-within:pointer-events-auto",
        mine ? "@max-2xl:end-0" : showSender ? "@max-2xl:start-10" : "@max-2xl:start-0",
        (menuOpen || pickerOpen) && "opacity-100",
      )}
    >
      <div className={cn("flex items-center rounded-full bg-surface p-0.5 shadow-bubble @max-2xl:p-1 @max-2xl:shadow-pop", mine && "flex-row-reverse")}>
      {canReact && (
        <ReactionPicker current={myReaction} onPick={(emoji) => onReact(message, emoji)} onOpenChange={setPickerOpen} align={mine ? "end" : "start"} />
      )}
      {canInteract && (
        <IconButton icon={Reply} label={t("chat.bubble.reply")} size="sm" className="rtl:[&_svg]:-scale-x-100" onClick={() => onReply(message)} />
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
            {actionItems.map(([action, Icon, label]) => (
              <DropdownMenu.Item key={action} className={menuItem} onSelect={() => onAction(action, message)}>
                <Icon aria-hidden="true" className={action === "forward" ? "rtl:-scale-x-100" : undefined} />
                {label}
              </DropdownMenu.Item>
            ))}
            {canEdit && (
              <DropdownMenu.Item className={menuItem} onSelect={() => onEdit(message)}>
                <Pencil aria-hidden="true" />
                {t("chat.bubble.edit")}
              </DropdownMenu.Item>
            )}
            {canDelete && (
              <>
                {(canInteract || copyable || actionItems.length > 0) && <DropdownMenu.Separator className={menuSeparator} />}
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
    </div>
  );

  // A received voice message from someone else, with a block in place, has nothing to offer.
  const hasActions = canReact || canInteract || canDelete || Boolean(copyable) || actionItems.length > 0;

  return (
    // tabIndex lets a tap on touch screens reveal the actions (via focus-within).
    <div
      id={`message-${message.id}`}
      tabIndex={-1}
      className={cn(
        "group relative flex items-start gap-2.5 rounded-bubble outline-none",
        mine ? "flex-row-reverse" : "flex-row",
        first ? "mt-3" : "mt-[3px]",
      )}
    >
      {showSender && !mine && (
        <span className="w-8 shrink-0" aria-hidden="true">
          {first && <Avatar name={message.sender.name} src={message.sender.avatar} size="sm" />}
        </span>
      )}
      <div className={cn("flex min-w-0 flex-col", bubbleWidth, mine ? "items-end" : "items-start")}>
        <Bubble
          mine={mine}
          first={first}
          sender={showSender && first && !mine ? message.sender.name : undefined}
          body={message.poll ? "" : (message.body ?? "")}
          forwarded={message.is_forwarded}
          mentions={message.mentions?.map((mention) => mention.name)}
          reply={message.reply_to ?? null}
          meId={meId}
          onQuoteClick={onQuoteClick}
          meta={meta}
          voice={message.type === "audio" ? (time) => <VoiceMessage media={voice} message={message} time={time} /> : undefined}
          poll={message.poll ? <PollCard message={message} mine={mine} canVote={canReact} /> : undefined}
          visual={visual.length > 0 ? <MediaGrid media={visual} onOpen={onOpenMedia} /> : undefined}
          files={files.length > 0 ? files.map((media) => <FileRow key={media.id} media={media} />) : undefined}
        />
        {reactions.length > 0 && (
          <Reactions reactions={reactions} meId={meId} mine={mine} disabled={!canReact} onToggle={(emoji) => onReact(message, emoji)} />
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
    <div className={cn("relative z-[1] -mt-1 flex flex-wrap gap-1 px-1.5", mine && "justify-end")}>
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
              "inline-flex h-7 animate-pop items-center gap-1 rounded-full border px-2 text-[0.9375rem] leading-none outline-none transition-colors duration-150",
              "focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
              reacted ? "border-primary/40 bg-primary-soft text-primary-soft-fg" : "border-line bg-surface text-fg-muted enabled:hover:bg-surface-2",
            )}
          >
            <span aria-hidden="true">{reaction.emoji}</span>
            {reaction.count > 1 && <span className="text-xs font-medium tabular-nums">{formatNumber(reaction.count)}</span>}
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
  const visual = pending.attachments?.filter((attachment) => attachment.kind !== "file") ?? [];
  const files = pending.attachments?.filter((attachment) => attachment.kind === "file") ?? [];
  const meta = failed ? (
    <CircleAlert className="size-3.5 text-danger" aria-label={t("status.failed")} />
  ) : (
    <MessageStatusIcon status="sending" />
  );

  return (
    <div className={cn("flex flex-col items-end", first ? "mt-3" : "mt-[3px]")}>
      <div className={cn("flex animate-bubble-in flex-col items-end", bubbleWidth)}>
        <Bubble
          mine
          first={first}
          body={pending.body}
          reply={pending.replyTo}
          meId={meId}
          onQuoteClick={onQuoteClick}
          meta={meta}
          voice={pending.voice ? (time) => <VoiceMessage local={pending.voice} time={time} /> : undefined}
          visual={
            visual.length > 0 ? (
              <div className="relative">
                <PendingMediaGrid attachments={visual} />
                {!failed && <SendingFiles pending={pending} onCancel={() => onDiscard(pending)} />}
              </div>
            ) : undefined
          }
          files={
            files.length > 0 ? (
              <>
                {files.map((attachment) => (
                  <PendingFileRow key={attachment.id} name={attachment.file.name} size={attachment.file.size}>
                    {!failed && visual.length === 0 && attachment === files[0] && <SendingFiles pending={pending} onCancel={() => onDiscard(pending)} inline />}
                  </PendingFileRow>
                ))}
              </>
            ) : undefined
          }
        />
      </div>
      {failed && (
        <p className="mt-1.5 flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5 text-[0.8125rem] text-danger shadow-bubble">
          {t("chat.bubble.notSent")}
          <button
            type="button"
            onClick={() => onRetry(pending)}
            className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            {t("chat.bubble.retry")}
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => onDiscard(pending)} className="font-semibold underline-offset-2 hover:underline">
            {t("chat.bubble.discard")}
          </button>
        </p>
      )}
    </div>
  );
}

/** How far the files of a message have got, and a way to stop them. */
function SendingFiles({ pending, onCancel, inline = false }: { pending: PendingMessage; onCancel: () => void; inline?: boolean }) {
  const { t } = useTranslation();
  const progress = useOutboxStore((s) => s.progress[pending.clientId] ?? 0);
  return (
    <button
      type="button"
      onClick={onCancel}
      aria-label={t("chat.media.stop")}
      title={t("chat.media.stop")}
      className={cn(
        "grid shrink-0 place-items-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2",
        inline ? "size-10 bg-fg/8 text-fg-muted hover:bg-fg/12 focus-visible:ring-ring" : "absolute inset-0 m-auto size-12 bg-black/55 text-white hover:bg-black/70 focus-visible:ring-white",
      )}
    >
      <svg viewBox="0 0 40 40" className="col-start-1 row-start-1 size-full -rotate-90" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-label={t("chat.media.sending")}>
        <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth="2.5" className="opacity-25" />
        <circle
          cx="20"
          cy="20"
          r="17"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.max(3, progress * 100)} 100`}
          className="transition-[stroke-dasharray] duration-200"
        />
      </svg>
      <X className="col-start-1 row-start-1 size-4" aria-hidden="true" />
    </button>
  );
}

/** The tail of the first bubble in a run, on the sender's side. */
function Tail({ mine }: { mine: boolean }) {
  return (
    <svg
      viewBox="0 0 9 12"
      aria-hidden="true"
      className={cn(
        "absolute top-0 h-3 w-[0.5625rem]",
        mine ? "start-full -ms-px -scale-x-100 fill-bubble-out rtl:scale-x-100" : "end-full -me-px fill-bubble-in rtl:-scale-x-100",
      )}
    >
      <path d="M9 0v12C7.8 7.6 5.2 4 1.2 2 .1 1.4.4 0 1.6 0Z" />
    </svg>
  );
}

function Bubble({
  mine,
  first,
  sender,
  body,
  forwarded = false,
  mentions,
  reply,
  meId,
  meta,
  voice,
  poll,
  visual,
  files,
  onQuoteClick,
}: {
  mine: boolean;
  first: boolean;
  /** Who it's from, where that isn't clear (in a group). */
  sender?: string;
  body: string;
  forwarded?: boolean;
  /** Names marked in the text. */
  mentions?: string[];
  reply: ReplyTo | null;
  meId?: number;
  /** The time and ticks, in the bottom corner. */
  meta: ReactNode;
  /** A voice message's player, in place of text. It finds room for the time itself. */
  voice?: (time: ReactNode) => ReactNode;
  /** A poll, in place of text. */
  poll?: ReactNode;
  /** Photos and videos, above the text (their caption). */
  visual?: ReactNode;
  files?: ReactNode;
  onQuoteClick: (messageId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  // Pictures and files go almost to the edge; what's written around them keeps its distance.
  const framed = Boolean(visual || files);
  const aside = framed && "px-1.5";
  const direction = textDirection(body) ?? i18n.dir();
  const large = isFewEmoji(body);
  // The time follows the last words when they end in its corner. Text that runs the other
  // way ends in the opposite one, so there it gets a line of its own.
  const inline = Boolean(body) && !large && direction === i18n.dir();
  const onPicture = Boolean(visual) && !body && !files;
  const time = (
    <span
      className={cn(
        "flex shrink-0 items-center justify-end gap-1 text-[0.6875rem] leading-4 whitespace-nowrap tabular-nums select-none",
        mine ? "text-bubble-out-muted" : "text-fg-subtle",
      )}
    >
      {meta}
    </span>
  );

  return (
    <div
      className={cn(
        "relative max-w-full min-w-0 rounded-bubble text-fg shadow-bubble",
        mine ? "bg-bubble-out" : "bg-bubble-in",
        first && (mine ? "rounded-se-none" : "rounded-ss-none"),
        framed ? "p-1" : "px-2.5 pt-1.5 pb-1",
      )}
    >
      {first && <Tail mine={mine} />}
      {sender && (
        <p className={cn("truncate text-[0.8125rem] font-medium", personColor(sender).ink, aside, framed && "pb-0.5")}>
          <bdi>{sender}</bdi>
        </p>
      )}
      {forwarded && (
        <p className={cn("mb-0.5 flex items-center gap-1 text-xs", mine ? "text-bubble-out-muted" : "text-fg-subtle", aside)}>
          <Forward className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
          {t("chat.forward.label")}
        </p>
      )}
      {reply && (
        <button
          type="button"
          onClick={() => onQuoteClick(reply.id)}
          className={cn(
            "relative mt-0.5 mb-1.5 block w-full min-w-44 overflow-hidden rounded-md bg-fg/5 py-1.5 ps-3.5 pe-2.5 text-start text-[0.8125rem] outline-none transition-colors duration-150 before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-current hover:bg-fg/8 focus-visible:ring-2 focus-visible:ring-ring",
            reply.sender.id === meId ? "text-primary" : personColor(reply.sender.name).ink,
          )}
        >
          <span className="block truncate font-medium">
            <bdi>{reply.sender.id === meId ? t("chat.bubble.you") : reply.sender.name}</bdi>
          </span>
          <span className="block text-fg-muted">
            <MessageSnippet message={reply} className="line-clamp-2" />
          </span>
        </button>
      )}
      {visual && (
        <div className="relative">
          {visual}
          {onPicture && (
            // "dark": white, and the lighter blue for ticks, in both themes.
            <span className="dark pointer-events-none absolute end-1.5 bottom-1.5 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[0.6875rem] leading-4 text-white tabular-nums select-none">
              {meta}
            </span>
          )}
        </div>
      )}
      {files && <div className={cn("flex w-76 max-w-full flex-col gap-1", visual && "mt-1")}>{files}</div>}
      {voice?.(time)}
      {poll}
      {body && (
        <p
          dir={direction}
          className={cn(
            "break-words whitespace-pre-wrap",
            large ? "text-[2.75rem] leading-tight" : "text-[0.9375rem] leading-normal",
            framed && "max-w-80 px-1.5 pt-1",
          )}
        >
          <MessageText text={body} mentions={mentions} />
          {inline && <span className="float-end ms-3 mt-2 -mb-1">{time}</span>}
        </p>
      )}
      {!inline && !onPicture && !voice && <div className={cn(framed ? "px-1.5 pt-0.5" : body && !large && "-mt-0.5")}>{time}</div>}
    </div>
  );
}
