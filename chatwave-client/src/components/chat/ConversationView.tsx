import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import { ArrowLeft, CalendarClock, FileUp, Info, PanelLeftOpen, Phone, Video, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAttachments } from "../../hooks/useAttachments";
import { useBlockActions } from "../../hooks/useBlocks";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useConversation } from "../../hooks/useConversations";
import {
  toReplyTo,
  useDeleteMessage,
  useEditMessage,
  useMarkAsRead,
  useMessageHistory,
  useReactToMessage,
  useSendMessage,
} from "../../hooks/useMessages";
import { useCall } from "../../hooks/useCall";
import { useMembers } from "../../hooks/useGroup";
import { useScheduled } from "../../hooks/useScheduled";
import { useMessageActions } from "../../hooks/useMessageActions";
import { isEditable } from "../../lib/messages";
import { getDraft, setDraft } from "../../lib/drafts";
import { cn, formatMoment, isTouchDevice } from "../../lib/utils";
import { useSendActivity } from "../../hooks/useRealtime";
import { useNow } from "../../hooks/useNow";
import { useAuthStore } from "../../stores/authStore";
import { useOutboxStore, type VoiceRecording } from "../../stores/outboxStore";
import { useUIStore } from "../../stores/uiStore";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { buttonStyles } from "../ui/buttonStyles";
import { IconButton } from "../ui/IconButton";
import { OneLine } from "../ui/OneLine";
import { Skeleton } from "../ui/Skeleton";
import { useActivityText } from "./activity";
import { Composer } from "./Composer";
import { ContactInfoPanel } from "./ContactInfoPanel";
import { DeleteMessageDialog } from "./DeleteMessageDialog";
import { ForwardDialog } from "./ForwardDialog";
import type { MessageAction } from "./MessageBubble";
import { GroupInfoPanel } from "./GroupInfoPanel";
import { MessageInfoDialog } from "./MessageInfoDialog";
import { PinnedBar } from "./PinnedBar";
import { MediaViewer } from "./media/MediaViewer";
import { MessageList } from "./MessageList";
import { PollDialog } from "./PollDialog";
import { ScheduleDialog, type Scheduling } from "./ScheduleDialog";

export function ConversationView({ conversationId, infoOpen }: { conversationId: number; infoOpen: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const meId = useAuthStore((s) => s.user?.id);
  const { conversation, notFound } = useConversation(conversationId);
  const history = useMessageHistory(conversationId);
  const pending = useOutboxStore(useShallow((s) => s.pending.filter((p) => p.conversationId === conversationId)));
  const { send, sendVoice, sendAttachments, retry, discard } = useSendMessage(conversationId);
  const edit = useEditMessage(conversationId);
  const remove = useDeleteMessage(conversationId);
  const react = useReactToMessage(conversationId);
  const sendActivity = useSendActivity(conversationId);

  const [text, setText] = useState(() => getDraft(conversationId));
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<{ message: Message; draft: string } | null>(null);
  const attachments = useAttachments();
  const canAttach = conversation?.can_message === true && editing === null;
  const drop = useFileDrop((files) => {
    void attachments.add(files);
    textareaRef.current?.focus();
  }, canAttach);
  /** What's open on the whole screen, and the messages to page through (or the chat's own). */
  const [viewing, setViewing] = useState<{ mediaId: number; messages: Message[] | null } | null>(null);
  const actions = useMessageActions();
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const { data: scheduled = [] } = useScheduled(conversationId);
  const [scheduling, setScheduling] = useState<Scheduling | null>(null);
  const [creatingPoll, setCreatingPoll] = useState(false);
  const [infoFor, setInfoFor] = useState<Message | null>(null);
  const act = (action: MessageAction, message: Message) => {
    if (action === "forward") setForwarding(message);
    else if (action === "info") setInfoFor(message);
    else actions[action].mutate(message);
  };
  const goTo = (messageId: number) => navigate(location.pathname, { replace: true, state: { ...(location.state as object | null), messageId } });
  const { data: group } = useMembers(conversationId, conversation?.type === "group");
  const others = useMemo(() => group?.members.map((member) => member.user).filter((user) => user.id !== meId), [group, meId]);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const latestIncomingId = useMemo(
    () => history.messages.findLast((m) => m.sender.id !== meId)?.id,
    [history.messages, meId],
  );
  useMarkAsRead(conversationId, latestIncomingId, conversation?.unread_count ?? 0);

  // Ready to type as soon as a conversation opens (not on phones: it would pop the keyboard).
  useEffect(() => {
    if (!isTouchDevice()) textareaRef.current?.focus();
  }, []);

  // Search results open the chat at a message.
  const jumpTo = useMemo(() => {
    const messageId = (location.state as { messageId?: number } | null)?.messageId;
    return messageId ? { messageId } : null;
  }, [location.state]);

  const openedFromChat = (location.state as { fromChat?: boolean } | null)?.fromChat === true;
  const openInfo = () => navigate(`/chat/${conversationId}/info`, { state: { fromChat: true } });
  // Closing goes back when the panel was opened from this chat, so the phone's back
  // button and the close button do the same thing and history doesn't pile up.
  const closeInfo = useCallback(() => {
    if (openedFromChat) navigate(-1);
    else navigate(`/chat/${conversationId}`, { replace: true });
  }, [conversationId, navigate, openedFromChat]);
  const closeChat = () => navigate("/chat");

  // Esc closes contact info, then the chat (like WhatsApp). Esc inside the composer,
  // a menu or a dialog is handled there first and marks the event as handled.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      // Check the address bar rather than `infoOpen`: after a quick first Esc,
      // this screen may not have re-rendered yet.
      if (window.location.pathname.endsWith("/info")) closeInfo();
      else navigate("/chat");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeInfo, navigate]);

  const focusComposer = () => requestAnimationFrame(() => textareaRef.current?.focus());

  const updateText = (value: string) => {
    setText(value);
    if (!editing) setDraft(conversationId, value);
  };

  const stopEditing = () => {
    if (!editing) return;
    setText(editing.draft);
    setEditing(null);
  };

  const startReply = (message: Message) => {
    stopEditing();
    setReplyTo(message);
    focusComposer();
  };

  const startEdit = (message: Message) => {
    setReplyTo(null);
    setEditing({ message, draft: editing ? editing.draft : text });
    setText(message.body ?? "");
    focusComposer();
  };

  const cancel = () => {
    if (editing) stopEditing();
    else setReplyTo(null);
    focusComposer();
  };

  const submit = () => {
    const body = text.trim();
    const files = editing ? [] : attachments.attachments;
    if (!body && files.length === 0) return;

    if (editing) {
      const { message, draft } = editing;
      if (body === message.body) {
        stopEditing();
        return;
      }
      edit.mutate(
        { id: message.id, body },
        {
          onSuccess: () => {
            setEditing(null);
            setText(draft);
          },
        },
      );
      return;
    }

    if (files.length > 0) {
      sendAttachments(body, files, replyTo ? toReplyTo(replyTo) : null);
      attachments.clear();
    } else {
      send(body, replyTo ? toReplyTo(replyTo) : null);
    }
    setText("");
    setReplyTo(null);
    setDraft(conversationId, "");
  };

  // A voice message can answer a quoted message too; whatever is typed stays as a draft.
  const submitVoice = (recording: VoiceRecording) => {
    sendVoice(recording, replyTo ? toReplyTo(replyTo) : null);
    setReplyTo(null);
    focusComposer();
  };

  const editLast = () => {
    const last = history.messages.findLast((m) => m.sender.id === meId && isEditable(m));
    if (last) startEdit(last);
  };

  if (notFound) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-canvas p-8 text-center">
        <h1 className="text-2xl leading-snug font-semibold">{t("chat.thread.notFound")}</h1>
        <p className="mt-2 max-w-sm leading-relaxed text-pretty text-fg-muted">{t("chat.thread.notFoundBody")}</p>
        <Link to="/chat" className={buttonStyles({ variant: "secondary", className: "mt-6" })}>
          {t("chat.thread.backToChats")}
        </Link>
      </div>
    );
  }


  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="relative icon-pattern flex min-w-0 flex-1 flex-col bg-chat" {...drop.handlers}>
        {drop.over && (
          <div className="pointer-events-none absolute inset-3 z-30 grid animate-fade-in place-items-center rounded-card border-2 border-dashed border-primary bg-surface">
            <p className="flex flex-col items-center gap-3 text-lg font-semibold text-primary">
              <FileUp className="size-8" aria-hidden="true" />
              {t("chat.media.dropHere")}
            </p>
          </div>
        )}
        <ThreadHeader conversation={conversation} onOpenInfo={openInfo} onClose={closeChat} />
        <PinnedBar conversationId={conversationId} canUnpin={conversation?.can_message ?? false} onGoTo={goTo} />

        <MessageList
          conversation={conversation}
          messages={history.messages}
          receipts={history.receipts}
          pending={pending}
          meId={meId}
          isLoading={history.isPending}
          hasOlder={history.hasNextPage}
          isLoadingOlder={history.isFetchingNextPage}
          loadOlder={() => void history.fetchNextPage()}
          loadUntil={history.loadUntil}
          jumpTo={jumpTo}
          canInteract={conversation?.can_message ?? false}
          onReply={startReply}
          onEdit={startEdit}
          onDelete={setDeleting}
          onReact={(message, emoji) => react.mutate({ message, emoji })}
          onAction={act}
          onOpenMedia={(mediaId) => setViewing({ mediaId, messages: null })}
          onRetry={retry}
          onDiscard={discard}
        />

        {scheduled.length > 0 && (
          <button
            type="button"
            onClick={() => setScheduling({ view: "list" })}
            className={cn(
              "mx-auto mb-2 flex animate-fade-in items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-sm font-medium shadow-bubble outline-none transition-colors duration-150 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring",
              scheduled.some((item) => item.has_failed) ? "text-danger" : "text-fg-muted",
            )}
          >
            <CalendarClock className="size-4" aria-hidden="true" />
            {t("scheduled.waiting", { count: scheduled.length })}
          </button>
        )}
        {conversation && !conversation.can_message ? (
          <BlockedNotice conversation={conversation} />
        ) : (
          <Composer
            value={text}
            onChange={updateText}
            onSubmit={submit}
            onActivity={sendActivity}
            onSendVoice={submitVoice}
            attachments={attachments}
            onSchedule={() => setScheduling({ view: "new", body: text })}
            onCreatePoll={() => setCreatingPoll(true)}
            onCancel={cancel}
            onEditLast={editLast}
            replyTo={replyTo}
            editing={editing?.message ?? null}
            meId={meId}
            textareaRef={textareaRef}
            members={others}
          />
        )}
      </div>

      {infoOpen && conversation?.group && (
        <GroupInfoPanel conversation={conversation} group={conversation.group} onClose={closeInfo} onOpenMedia={(mediaId, messages) => setViewing({ mediaId, messages })} />
      )}
      {infoOpen && conversation?.type === "private" && <ContactInfoPanel conversation={conversation} onClose={closeInfo} onOpenMedia={(mediaId, messages) => setViewing({ mediaId, messages })} />}

      <MediaViewer
        messages={viewing?.messages ?? history.messages}
        mediaId={viewing?.mediaId ?? null}
        onChange={(mediaId) => setViewing((current) => current && { ...current, mediaId })}
        onClose={() => setViewing(null)}
        onGoTo={(messageId) => {
          setViewing(null);
          navigate(`/chat/${conversationId}`, { replace: true, state: { messageId } });
        }}
      />

      <ScheduleDialog
        conversationId={conversationId}
        scheduling={scheduling}
        onClose={() => setScheduling(null)}
        onScheduled={() => {
          setText("");
          setDraft(conversationId, "");
        }}
      />
      <PollDialog conversationId={conversationId} open={creatingPoll} onClose={() => setCreatingPoll(false)} />
      <ForwardDialog message={forwarding} onClose={() => setForwarding(null)} />
      <MessageInfoDialog message={infoFor} onClose={() => setInfoFor(null)} />
      <DeleteMessageDialog
        message={deleting}
        deleting={remove.isPending || actions.hide.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={(message, forEveryone) => {
          const after = {
            onSettled: () => setDeleting(null),
            onSuccess: () => {
              if (editing?.message.id === message.id) stopEditing();
              if (replyTo?.id === message.id) setReplyTo(null);
            },
          };
          if (forEveryone) remove.mutate(message.id, after);
          else actions.hide.mutate(message, after);
        }}
      />
    </div>
  );
}

function ThreadHeader({
  conversation,
  onOpenInfo,
  onClose,
}: {
  conversation: Conversation | undefined;
  onOpenInfo: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  // Re-render periodically so "Last seen 2 minutes ago" keeps counting.
  const now = useNow(30_000);
  const chatListHidden = useUIStore((s) => s.chatListHidden);
  const setChatListHidden = useUIStore((s) => s.setChatListHidden);
  const { start } = useCall();
  const permissions = useAuthStore((s) => s.user?.permissions);
  const isPrivate = conversation?.type === "private";
  const online = isPrivate && conversation.is_online === true;

  const activity = useActivityText(conversation);
  let subtitle = "";
  if (activity) {
    subtitle = activity;
  } else if (conversation?.type === "group") {
    subtitle = t("chat.groups.people", { count: conversation.group?.members_count ?? 0 });
  } else if (online) {
    subtitle = t("chat.thread.online");
  } else if (conversation?.last_seen_at) {
    subtitle = formatMoment(conversation.last_seen_at, now, "lastSeen");
  } else if (isPrivate) {
    subtitle = isTouchDevice() ? t("chat.thread.tapForInfo") : t("chat.thread.clickForInfo");
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-1 border-b border-line bg-surface px-2 md:px-3">
      <Link
        to="/chat"
        aria-label={t("chat.thread.backToChats")}
        className="grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors hover:bg-fg/7 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring md:hidden"
      >
        <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
      </Link>
      {chatListHidden && (
        <IconButton
          icon={PanelLeftOpen}
          label={t("chat.list.show")}
          className="hidden md:inline-grid rtl:[&_svg]:-scale-x-100"
          onClick={() => setChatListHidden(false)}
        />
      )}

      {conversation ? (
        <button
          type="button"
          onClick={onOpenInfo}
          className="flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-lg px-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <Avatar name={conversation.name} src={conversation.avatar} online={conversation.is_online} size="md" />
          <span className="min-w-0">
            <OneLine className="text-base leading-snug font-semibold">{conversation.name ?? t("chat.thread.conversation")}</OneLine>
            {subtitle && (
              <OneLine className={cn("text-[0.8125rem] leading-snug", activity ? "text-success" : "text-fg-muted")}>{subtitle}</OneLine>
            )}
            <span className="sr-only">. {t("chat.thread.openInfo")}</span>
          </span>
        </button>
      ) : (
        <div className="flex flex-1 items-center gap-3 px-2" aria-label={t("chat.thread.loading")}>
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
      )}

      <div className="ms-auto flex shrink-0 items-center">
        {isPrivate && conversation.can_message && (
          <>
            <IconButton icon={Phone} label={t("calls.startVoice")} onClick={() => start(conversation.id, "voice")} className={cn(!permissions?.includes("calls.voice") && "opacity-45")} />
            <IconButton icon={Video} label={t("calls.startVideo")} onClick={() => start(conversation.id, "video")} className={cn(!permissions?.includes("calls.video") && "opacity-45")} />
          </>
        )}
        {/* Small phones have no room for it: selecting the name does the same. */}
        {conversation && <IconButton icon={Info} label={t(isPrivate ? "chat.thread.contactInfo" : "chat.groups.info")} className="hidden min-[26rem]:inline-grid" onClick={onOpenInfo} />}
        <IconButton icon={X} label={t("chat.thread.close")} className="hidden md:inline-grid" onClick={onClose} />
      </div>
    </header>
  );
}

/** Replaces the message box when you can't write: a block, or a group where only admins do. */
function BlockedNotice({ conversation }: { conversation: Conversation }) {
  const { t } = useTranslation();
  const { unblock } = useBlockActions();
  const name = conversation.name ?? t("chat.blocked.thisPerson");
  const firstName = name.split(" ")[0];
  const person = conversation.participant;

  return (
    <div className="flex min-h-16 shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-[0.9375rem] text-fg-muted">
      {conversation.group ? (
        <span>{t("chat.groups.onlyAdminsWrite")}</span>
      ) : conversation.is_blocked ? (
        <>
          <span>{t("chat.blocked.youBlocked", { name: firstName })}</span>
          {person && (
            <Button variant="secondary" size="sm" loading={unblock.isPending} onClick={() => unblock.mutate({ id: person.id, name: firstName })}>
              {t("chat.blocked.unblock")}
            </Button>
          )}
        </>
      ) : (
        <span>{t("chat.blocked.cantMessage", { name: firstName })}</span>
      )}
    </div>
  );
}
