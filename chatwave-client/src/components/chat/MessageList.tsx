import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import { ArrowDown, Loader2, Mic, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { useCall } from "../../hooks/useCall";
import { describeCall } from "../../lib/calls/describe";
import { statusOf } from "../../lib/receipts";
import { cn, formatDayLabel, formatTime } from "../../lib/utils";
import { selectActivity, useRealtimeStore } from "../../stores/realtimeStore";
import type { PendingMessage } from "../../stores/outboxStore";
import type { Conversation } from "../../types/conversation";
import type { Message, Receipts } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { Skeleton } from "../ui/Skeleton";
import { MessageSnippet } from "./MessageSnippet";
import { MessageBubble, PendingBubble, type MessageAction } from "./MessageBubble";

/** Messages from the same person this close together are drawn as one run. */
const RUN_GAP_MINUTES = 5;

interface MessageListProps {
  conversation: Conversation | undefined;
  messages: Message[];
  /** The other person's progress in a private chat, for the ticks on your messages. */
  receipts: Receipts | null | undefined;
  pending: PendingMessage[];
  meId?: number;
  isLoading: boolean;
  hasOlder: boolean;
  isLoadingOlder: boolean;
  loadOlder: () => void;
  /** Loads history back to a message; false if it isn't in this conversation any more. */
  loadUntil: (messageId: number) => Promise<boolean>;
  /** A message to go to (from a search result). A new object goes there again. */
  jumpTo: { messageId: number } | null;
  /** Whether messages can be sent here (false when there's a block): no replies or reactions. */
  canInteract: boolean;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onReact: (message: Message, emoji: string | null) => void;
  onAction: (action: MessageAction, message: Message) => void;
  onOpenMedia: (mediaId: number) => void;
  onRetry: (pending: PendingMessage) => void;
  onDiscard: (pending: PendingMessage) => void;
}

interface Row {
  message: Message;
  /** The first of a run from the same person. */
  first: boolean;
}

/** Where a day's label is held, below the top of the list ("top-2"). */
const LABEL_TOP = 8;

/** What the conversation itself says: days, and things that happened. */
const chip = "rounded-lg bg-surface px-3 py-1 text-[0.8125rem] text-fg-muted shadow-bubble";

function groupByDay(messages: Message[]) {
  const days: { key: string; label: string; rows: Row[] }[] = [];
  const sameRun = (a?: Message, b?: Message) =>
    !!a &&
    !!b &&
    !["system", "call"].includes(a.type) &&
    !["system", "call"].includes(b.type) &&
    a.sender.id === b.sender.id &&
    dayjs(a.created_at).isSame(b.created_at, "day") &&
    Math.abs(dayjs(b.created_at).diff(a.created_at, "minute")) < RUN_GAP_MINUTES;

  messages.forEach((message, i) => {
    const key = dayjs(message.created_at).format("YYYY-MM-DD");
    if (days.at(-1)?.key !== key) {
      days.push({ key, label: formatDayLabel(message.created_at), rows: [] });
    }
    days.at(-1)!.rows.push({
      message,
      first: !sameRun(messages[i - 1], message),
    });
  });
  return days;
}

export function MessageList({
  conversation,
  messages,
  receipts,
  pending,
  meId,
  isLoading,
  hasOlder,
  isLoadingOlder,
  loadOlder,
  loadUntil,
  jumpTo,
  canInteract,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onAction,
  onOpenMedia,
  onRetry,
  onDiscard,
}: MessageListProps) {
  const { t } = useTranslation();
  // The scroller is flex-col-reverse, so the browser keeps it pinned to the newest message
  // and loading older history above doesn't move what's on screen. scrollTop is 0 at the
  // bottom and negative when scrolled up.
  const scrollRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [leftBottomAtId, setLeftBottomAtId] = useState(0);

  // Day labels are words ("Today"), so regroup when the language changes.
  const days = useMemo(() => groupByDay(messages), [messages, i18n.resolvedLanguage]); // eslint-disable-line react-hooks/exhaustive-deps
  const newestId = messages.at(-1)?.id ?? 0;
  const hasUnseen = !atBottom && newestId > leftBottomAtId;

  // Load older messages when the top of the history scrolls into view.
  useEffect(() => {
    const root = scrollRef.current;
    const target = topRef.current;
    if (!root || !target || !hasOlder || isLoadingOlder) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadOlder();
      },
      { root, rootMargin: "400px 0px 0px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasOlder, isLoadingOlder, loadOlder, messages.length]);

  // Sending your own message always brings you back to the bottom.
  const pendingCount = pending.length;
  useLayoutEffect(() => {
    if (pendingCount > 0) scrollRef.current?.scrollTo({ top: 0 });
  }, [pendingCount]);

  const [finding, setFinding] = useState(false);
  const scrollToMessage = async (id: number) => {
    let element = document.getElementById(`message-${id}`);
    const near = element !== null;
    if (!element) {
      setFinding(true);
      const found = await loadUntil(id).catch(() => false);
      setFinding(false);
      // Give the newly loaded messages a moment to appear.
      for (let i = 0; found && !element && i < 30; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        element = document.getElementById(`message-${id}`);
      }
    }
    if (!element) {
      toast(t("chat.messages.notFound"));
      return;
    }
    // Far away, go straight there rather than scrolling past everything in between.
    element.scrollIntoView({ behavior: near ? "smooth" : "instant", block: "center" });
    element.classList.remove("animate-flash");
    void element.offsetWidth; // restart the highlight animation
    element.classList.add("animate-flash");
  };

  const goTo = useRef(scrollToMessage);
  useEffect(() => {
    goTo.current = scrollToMessage;
  });
  useEffect(() => {
    if (jumpTo && !isLoading) void goTo.current(jumpTo.messageId);
  }, [jumpTo, isLoading]);

  // Each day's label stays at the top while you scroll through that day, then gets out of
  // the way. Marked on the elements themselves, so scrolling doesn't draw the list again.
  const scrollingTimer = useRef(0);
  const markStuckDays = () => {
    const el = scrollRef.current;
    if (!el) return;
    const { top } = el.getBoundingClientRect();
    for (const day of el.querySelectorAll("section")) day.toggleAttribute("data-stuck", day.getBoundingClientRect().top < top + LABEL_TOP);
  };
  useLayoutEffect(markStuckDays, [days, isLoading]);
  useEffect(() => () => window.clearTimeout(scrollingTimer.current), []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    markStuckDays();
    el.toggleAttribute("data-scrolling", true);
    window.clearTimeout(scrollingTimer.current);
    scrollingTimer.current = window.setTimeout(() => el.removeAttribute("data-scrolling"), 1200);
    const bottom = Math.abs(el.scrollTop) < 80;
    if (bottom !== atBottom) {
      setAtBottom(bottom);
      if (!bottom) setLeftBottomAtId(newestId);
    }
  };

  const showSender = conversation?.type === "group";

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="scrollbar-thin flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain"
      >
        <div role="log" aria-label={t("chat.messages.label")} className="@container w-full px-3 pt-4 pb-4 md:px-[5%]">
          <div ref={topRef} />

          {isLoading ? (
            <MessagesSkeleton />
          ) : (
            <>
              {(isLoadingOlder || finding) && (
                <div className="flex justify-center py-3" role="status">
                  <Loader2 className="size-5 animate-spin text-fg-subtle" aria-label={t("chat.messages.loadingOlder")} />
                </div>
              )}

              {!hasOlder && conversation && <ConversationStart conversation={conversation} />}

              {days.map((day) => (
                <section key={day.key} aria-label={day.label}>
                  <div className="pointer-events-none sticky top-2 z-10 my-4 flex justify-center">
                    <span className={cn(chip, "transition-opacity duration-300 [[data-stuck]_&]:opacity-0 [[data-scrolling]_[data-stuck]_&]:opacity-100")}>{day.label}</span>
                  </div>
                  {day.rows.map(({ message, first }) => message.type === "system" ? (
                    <Notice key={message.id} message={message} />
                  ) : message.type === "call" ? (
                    <CallNotice key={message.id} message={message} mine={message.sender.id === meId} canCall={canInteract} />
                  ) : (
                    <MessageBubble
                      key={message.id}
                      message={message}
                      meId={meId}
                      mine={message.sender.id === meId}
                      status={statusOf(message, receipts, meId)}
                      first={first}
                      showSender={showSender}
                      canInteract={canInteract}
                      canReact={canInteract || conversation?.type === "group"}
                      onReply={onReply}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      onReact={onReact}
                      onQuoteClick={(id) => void scrollToMessage(id)}
                      onAction={onAction}
                      onOpenMedia={onOpenMedia}
                    />
                  ))}
                </section>
              ))}

              {pending.map((item, index) => (
                <PendingBubble
                  key={item.clientId}
                  pending={item}
                  meId={meId}
                  first={index === 0 && messages.at(-1)?.sender.id !== meId}
                  onRetry={onRetry}
                  onDiscard={onDiscard}
                  onQuoteClick={(id) => void scrollToMessage(id)}
                />
              ))}

              {conversation && <ActivityBubble conversationId={conversation.id} />}
            </>
          )}
        </div>
      </div>

      {!atBottom && (
        <button
          type="button"
          onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
          className={cn(
            "absolute end-4 bottom-4 inline-flex h-11 animate-pop items-center gap-2 rounded-full px-4 text-sm font-medium shadow-pop outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
            hasUnseen ? "bg-primary text-primary-fg hover:bg-primary-hover" : "w-11 justify-center bg-surface px-0 text-fg-muted hover:text-fg",
          )}
          aria-label={hasUnseen ? t("chat.messages.jumpNew") : t("chat.messages.jumpLatest")}
        >
          <ArrowDown className="size-5" aria-hidden="true" />
          {hasUnseen && <span>{t("chat.messages.newMessages")}</span>}
        </button>
      )}
    </div>
  );
}

/** Three dots (or a microphone) where the next message will appear. */
function ActivityBubble({ conversationId }: { conversationId: number }) {
  const people = useRealtimeStore(selectActivity(conversationId));
  if (people.length === 0) return null;
  // The header says who, in words.
  return (
    <div aria-hidden="true" className="mt-3 flex animate-bubble-in">
      <span className="flex h-9 items-center gap-1.5 rounded-bubble bg-bubble-in px-3.5 text-fg-subtle shadow-bubble">
        {people.every((person) => person.activity === "recording") && <Mic className="me-0.5 size-4 text-danger" />}
        {[0, 1, 2].map((dot) => (
          <span key={dot} className="size-1.5 animate-typing rounded-full bg-current" style={{ animationDelay: `${dot * 160}ms` }} />
        ))}
      </span>
    </div>
  );
}

/** Something that happened in the group: "Maya added Sam". */
function Notice({ message }: { message: Message }) {
  return (
    <div id={`message-${message.id}`} className="my-2.5 flex justify-center rounded-lg px-4">
      <span className={cn(chip, "max-w-md text-center leading-snug")}>
        <MessageSnippet message={message} className="text-balance" />
      </span>
    </div>
  );
}

/** A call that was, or wasn't, answered. Selecting it calls back. */
function CallNotice({ message, mine, canCall }: { message: Message; mine: boolean; canCall: boolean }) {
  const { t } = useTranslation();
  const { start } = useCall();
  const { call } = message;
  if (!call) return null;
  const missed = call.outcome !== "answered";
  const Icon = call.kind === "video" ? Video : missed && !mine ? PhoneMissed : mine ? PhoneOutgoing : PhoneIncoming;
  return (
    <div id={`message-${message.id}`} className={cn("mt-3 flex rounded-bubble", mine ? "justify-end" : "justify-start")}>
      <button
        type="button"
        disabled={!canCall}
        title={canCall ? t("calls.callAgain") : undefined}
        onClick={() => start(message.conversation_id, call.kind)}
        className={cn(
          "flex min-w-52 items-center gap-3 rounded-bubble p-2 pe-4 text-start shadow-bubble outline-none focus-visible:ring-2 focus-visible:ring-ring",
          mine ? "bg-bubble-out" : "bg-bubble-in",
        )}
      >
        <span className={cn("grid size-10 place-items-center rounded-full bg-fg/6", missed && !mine ? "text-danger" : "text-fg-muted")}>
          <Icon className="size-5 rtl:-scale-x-100" aria-hidden="true" />
        </span>
        <span>
          <span className="block text-[0.9375rem]">{describeCall(call, mine, t)}</span>
          <time dateTime={message.created_at} className={cn("block text-xs", mine ? "text-bubble-out-muted" : "text-fg-subtle")}>
            {formatTime(message.created_at)}
          </time>
        </span>
      </button>
    </div>
  );
}

function ConversationStart({ conversation }: { conversation: Conversation }) {
  const { t } = useTranslation();
  const name = conversation.name ?? t("chat.thread.conversation");
  const firstName = name.split(" ")[0];

  return (
    <div className="flex flex-col items-center px-4 pt-10 pb-2 text-center">
      <Avatar name={name} src={conversation.avatar} size="xl" />
      <h3 dir="auto" className="mt-3 text-lg font-semibold">
        {name}
      </h3>
      <p className={cn(chip, "mt-2 max-w-sm py-1.5 leading-snug text-balance")}>
        {conversation.type === "group"
          ? t("chat.messages.groupStart")
          : t("chat.messages.privateStart", { name: firstName })}
      </p>
    </div>
  );
}

function MessagesSkeleton() {
  const { t } = useTranslation();
  const rows = [
    { mine: false, width: "w-2/5" },
    { mine: false, width: "w-1/3" },
    { mine: true, width: "w-1/2" },
    { mine: false, width: "w-3/5" },
    { mine: true, width: "w-1/4" },
    { mine: true, width: "w-2/5" },
  ];
  return (
    <div aria-label={t("chat.messages.loading")} className="space-y-2 pt-6">
      {rows.map((row, i) => (
        <div key={i} className={cn("flex", row.mine ? "justify-end" : "justify-start")}>
          <Skeleton className={cn("h-10 rounded-bubble", row.width)} />
        </div>
      ))}
    </div>
  );
}
