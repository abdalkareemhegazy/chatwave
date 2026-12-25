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
  first: boolean;
  last: boolean;
}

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
      last: !sameRun(message, messages[i + 1]),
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

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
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
        className="scrollbar-thin fade-bottom flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain"
      >
        <div role="log" aria-label={t("chat.messages.label")} className="w-full px-3 pt-4 pb-6 md:px-6 lg:px-8">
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
                  <div className="sticky top-2 z-10 my-4 flex justify-center">
                    <span className="rounded-full bg-surface/80 px-3.5 py-1 text-xs font-semibold text-fg-muted shadow-soft ring-1 ring-line backdrop-blur-md">
                      {day.label}
                    </span>
                  </div>
                  {day.rows.map(({ message, first, last }) => message.type === "system" ? (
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
                      last={last}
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
            "absolute end-5 bottom-5 inline-flex h-11 animate-pop items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-pop outline-none transition-[transform,filter] duration-200 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
            hasUnseen ? "bg-action text-white" : "w-11 justify-center border border-line bg-surface/90 px-0 text-fg backdrop-blur-md",
          )}
          aria-label={hasUnseen ? t("chat.messages.jumpNew") : t("chat.messages.jumpLatest")}
        >
          <ArrowDown className="size-4" aria-hidden="true" />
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
    <div aria-hidden="true" className="mt-3.5 flex origin-bottom-left animate-bubble-in rtl:origin-bottom-right">
      <span className="flex h-10 items-center gap-1.5 rounded-[1.375rem] rounded-es-[0.4rem] bg-bubble-in px-4 text-fg-subtle shadow-soft ring-1 ring-line">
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
    <div id={`message-${message.id}`} className="my-2.5 flex justify-center rounded-3xl px-4">
      <span className="max-w-md rounded-2xl bg-surface/75 px-3.5 py-1 text-center text-xs leading-snug font-medium text-fg-muted shadow-soft ring-1 ring-line">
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
    <div id={`message-${message.id}`} className={cn("mt-3.5 flex rounded-3xl", mine ? "justify-end" : "justify-start")}>
      <button
        type="button"
        disabled={!canCall}
        title={canCall ? t("calls.callAgain") : undefined}
        onClick={() => start(message.conversation_id, call.kind)}
        className="flex items-center gap-3 rounded-[1.375rem] bg-surface px-3 py-2.5 text-start shadow-soft ring-1 ring-line outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring enabled:hover:ring-line-strong"
      >
        <span className={cn("grid size-10 place-items-center rounded-full", missed && !mine ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary-soft-fg")}>
          <Icon className="size-[1.125rem] rtl:-scale-x-100" aria-hidden="true" />
        </span>
        <span>
          <span className="block text-sm font-semibold">{describeCall(call, mine, t)}</span>
          <time dateTime={message.created_at} className="block text-xs text-fg-subtle">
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
      <span className="relative grid place-items-center">
        <span aria-hidden="true" className="absolute size-24 rounded-full bg-primary/25 blur-2xl" />
        <Avatar name={name} src={conversation.avatar} size="xl" className="relative rounded-full ring-4 ring-surface/80" />
      </span>
      <h3 dir="auto" className="mt-4 font-display text-xl font-extrabold tracking-[-0.02em]">
        {name}
      </h3>
      <p className="mt-2.5 max-w-xs rounded-2xl bg-surface/75 px-4 py-2 text-[0.8125rem] leading-snug font-medium text-fg-muted shadow-soft ring-1 ring-line">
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
          <Skeleton className={cn("h-11 rounded-[1.375rem]", row.width)} />
        </div>
      ))}
    </div>
  );
}
