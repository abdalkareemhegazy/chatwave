import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  deleteMessage,
  editMessage,
  getMessage,
  getMessages,
  markAsRead,
  sendMessage,
  saveTranscript,
  sendVoiceMessage,
  setReaction,
  type MessagePage,
} from "../api/messages";
import i18n from "../i18n";
import { discardUploads, sendAttachments } from "../api/uploads";
import type { Attachment } from "../lib/attachments";
import { getErrorMessage, getStatus } from "../lib/errors";
import { sameReceipts, statusOf } from "../lib/receipts";
import { saveTranscript as rememberTranscript } from "../lib/speech/transcripts";
import { uid } from "../lib/utils";
import { useAuthStore } from "../stores/authStore";
import { mediaKeys } from "./useMedia";
import { useRealtimeStore } from "../stores/realtimeStore";
import { useOutboxStore, type PendingMessage, type VoiceRecording } from "../stores/outboxStore";
import type { Message, MessageReaction, ReplyTo, Transcript } from "../types/message";
import type { PublicUser } from "../types/user";
import { bumpConversation, conversationKeys, patchConversation } from "./useConversations";
import { useDocumentVisible } from "./useDocumentVisible";

type History = InfiniteData<MessagePage, string | null>;

export const messageKeys = {
  history: (conversationId: number) => ["messages", conversationId] as const,
  poll: (conversationId: number) => ["messages", conversationId, "poll"] as const,
};

/** Without a real-time connection, check the open conversation for new messages this often. */
const POLL_MS = 4_000;
/** With one, this is only a safety net. */
const CONNECTED_POLL_MS = 30_000;

/**
 * Message history, oldest first. Older pages load on demand; new messages arrive by
 * polling just the newest page and merging it in (refetching every loaded page each
 * time would multiply requests the further back someone scrolls).
 */
export function useMessageHistory(conversationId: number) {
  const queryClient = useQueryClient();

  // Read as state, so losing the connection restarts the timer with the shorter wait.
  const connected = useRealtimeStore((state) => state.connected);
  const history = useInfiniteQuery({
    queryKey: messageKeys.history(conversationId),
    queryFn: ({ pageParam, signal }) => getMessages(conversationId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
    staleTime: Infinity,
  });

  useQuery({
    queryKey: messageKeys.poll(conversationId),
    queryFn: async ({ signal }) => {
      const latest = await getMessages(conversationId, null, signal);
      const key = messageKeys.history(conversationId);
      // Older messages on their way will put back the list as it was when they were asked
      // for, so add the new ones after them.
      await queryClient.getQueryCache().find({ queryKey: key, exact: true })?.promise?.catch(() => {});
      signal.throwIfAborted();
      const cached = queryClient.getQueryData<History>(key);
      if (cached) {
        const merged = mergeNewestPage(cached, latest);
        if (merged) {
          queryClient.setQueryData(key, merged);
        } else {
          await queryClient.invalidateQueries({ queryKey: key, exact: true });
        }
      }
      syncPreviewStatus(queryClient, conversationId, latest);
      return latest.messages[0]?.id ?? 0;
    },
    enabled: history.isSuccess,
    refetchInterval: connected ? CONNECTED_POLL_MS : POLL_MS,
  });

  const [now, setNow] = useState(() => Date.now());
  const messages = useMemo(() => {
    const seen = new Set<number>();
    const list: Message[] = [];
    for (const page of history.data?.pages ?? []) {
      for (const message of page.messages) {
        if (!seen.has(message.id) && !(message.expires_at && +new Date(message.expires_at) <= now)) {
          seen.add(message.id);
          list.push(message);
        }
      }
    }
    return list.reverse();
  }, [history.data, now]);

  // Disappearing messages go the moment their time is up.
  useEffect(() => {
    const next = Math.min(...messages.map((message) => (message.expires_at ? +new Date(message.expires_at) : Infinity)));
    if (next === Infinity) return;
    // Timers can't be longer than 24 days; look again every hour.
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(3_600_000, Math.max(250, next - Date.now())));
    return () => window.clearTimeout(timer);
  }, [messages, now]);

  // The newest page carries the newest receipts (it's the one that's polled).
  const receipts = history.data?.pages[0]?.receipts;

  /**
   * Loads history back to a message (to jump to a quote or a search result). Everything in
   * between is loaded too, so the conversation stays continuous. False if it isn't there.
   */
  const loadUntil = useCallback(
    async (messageId: number): Promise<boolean> => {
      const key = messageKeys.history(conversationId);
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      for (;;) {
        const loaded = queryClient.getQueryData<History>(key);
        const last = loaded?.pages.at(-1);
        if (!loaded || !last) return false;
        if (loaded.pages.some((page) => page.messages.some((m) => m.id === messageId))) return true;
        if (!last.next_cursor || (last.messages.at(-1)?.id ?? 0) < messageId) return false;

        const cursor = last.next_cursor;
        const page = await getMessages(conversationId, cursor, undefined, messageId);
        queryClient.setQueryData<History>(key, (data) =>
          // Unless scrolling loaded the same page meanwhile.
          data && data.pages.at(-1)?.next_cursor === cursor
            ? { pages: [...data.pages, page], pageParams: [...data.pageParams, cursor] }
            : data,
        );
      }
    },
    [conversationId, queryClient],
  );

  return { ...history, messages, receipts, loadUntil };
}

/** Keeps the ticks on the chat list's preview in step with the open conversation. */
function syncPreviewStatus(queryClient: QueryClient, conversationId: number, latest: MessagePage) {
  const meId = useAuthStore.getState().user?.id;
  patchConversation(queryClient, conversationId, (conversation) => {
    const last = conversation.last_message;
    if (!last || last.sender.id !== meId) return conversation;
    const status = statusOf(last, latest.receipts, meId);
    return status === (last.status ?? null) ? conversation : { ...conversation, last_message: { ...last, status } };
  });
}

/**
 * Put the newest page (newest first) in front of the cached history. Returns null when
 * the newest page doesn't reach the messages we already have, i.e. there may be a gap.
 */
function mergeNewestPage(cached: History, newest: MessagePage): History | null {
  const [first, ...rest] = cached.pages;
  if (!first) return null;

  if (newest.messages.length === 0) {
    return { pages: [{ messages: [], next_cursor: null, receipts: newest.receipts }], pageParams: [null] };
  }

  const oldestInWindow = newest.messages[newest.messages.length - 1].id;
  const newestCached = first.messages[0]?.id ?? 0;
  if (newest.next_cursor && first.messages.length > 0 && oldestInWindow > newestCached) {
    return null;
  }

  // The window replaces what it covers (picking up edits and deletions there); anything
  // older stays, so the first page's cursor still points at the right place.
  const merged = [...newest.messages, ...first.messages.filter((m) => m.id < oldestInWindow)];
  const unchanged =
    sameReceipts(first.receipts, newest.receipts) &&
    merged.length === first.messages.length &&
    merged.every((m, i) => {
      const old = first.messages[i];
      return m.id === old.id && changesKey(m) === changesKey(old);
    });

  return unchanged
    ? cached
    : { ...cached, pages: [{ ...first, messages: merged, receipts: newest.receipts }, ...rest] };
}

/** Everything about a message that can change, as one string: equal strings mean nothing did. */
function changesKey(message: Message): string {
  return JSON.stringify([
    message.body,
    message.edited_at,
    message.is_starred,
    message.pinned_at,
    (message.reactions ?? []).map((r) => [r.emoji, r.users.map((u) => u.id)]),
    (message.media ?? []).map((m) => m.transcript?.text),
  ]);
}

export function updateHistory(
  queryClient: QueryClient,
  conversationId: number,
  update: (messages: Message[], pageIndex: number) => Message[],
) {
  queryClient.setQueryData<History>(messageKeys.history(conversationId), (data) =>
    data ? { ...data, pages: data.pages.map((page, i) => ({ ...page, messages: update(page.messages, i) })) } : data,
  );
}

/** A loaded message changed: fetch it again, or drop it if it's gone. */
export async function refreshMessage(queryClient: QueryClient, conversationId: number, messageId: number, deleted: boolean) {
  const loaded = queryClient
    .getQueryData<History>(messageKeys.history(conversationId))
    ?.pages.some((page) => page.messages.some((m) => m.id === messageId));
  if (!loaded) return;

  const drop = () => updateHistory(queryClient, conversationId, (messages) => messages.filter((m) => m.id !== messageId));
  if (deleted) return drop();
  try {
    const fresh = await getMessage(messageId);
    updateHistory(queryClient, conversationId, (messages) => messages.map((m) => (m.id === messageId ? fresh : m)));
  } catch (error) {
    if (getStatus(error) === 404) drop();
  }
}

export function toReplyTo(message: Message): ReplyTo {
  return { id: message.id, type: message.type, body: message.body, sender: message.sender };
}

/** Files on their way, by message, so they can be stopped. */
const uploading = new Map<string, AbortController>();

// Closing the page would stop them, so ask first.
window.addEventListener("beforeunload", (event) => {
  if (uploading.size > 0) event.preventDefault();
});

/** Sending shows the message immediately; failures stay visible with Retry. */
export function useSendMessage(conversationId: number) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (pending: PendingMessage) => {
      const reply_to_id = pending.replyTo?.id ?? null;
      if (pending.attachments) {
        const controller = new AbortController();
        uploading.set(pending.clientId, controller);
        return sendAttachments(
          conversationId,
          { body: pending.body, attachments: pending.attachments, reply_to_id },
          (progress) => useOutboxStore.getState().setProgress(pending.clientId, progress),
          controller.signal,
        ).finally(() => uploading.delete(pending.clientId));
      }
      return pending.voice
        ? sendVoiceMessage(conversationId, {
            audio: pending.voice.blob,
            durationMs: pending.voice.durationMs,
            waveform: pending.voice.waveform,
            reply_to_id,
          })
        : sendMessage(conversationId, { body: pending.body, reply_to_id });
    },
    onSuccess: (message, pending) => {
      // This device already has the pictures: no need to fetch them back.
      pending.attachments?.forEach((attachment, i) => {
        const media = message.media?.[i];
        if (!media) return;
        if (attachment.thumbnail && media.has_thumbnail) queryClient.setQueryData(mediaKeys.thumbnail(media.id), attachment.thumbnail);
        if (media.kind === "image") queryClient.setQueryData(mediaKeys.file(media.id), attachment.file);
      });
      if (pending.attachments) void queryClient.invalidateQueries({ queryKey: ["shared-media", conversationId] });
      updateHistory(queryClient, conversationId, (messages, page) =>
        page === 0 && !messages.some((m) => m.id === message.id) ? [message, ...messages] : messages,
      );
      useOutboxStore.getState().remove(pending.clientId);
      bumpConversation(queryClient, message);
    },
    onError: (error, pending) => {
      if (!useOutboxStore.getState().pending.some((m) => m.clientId === pending.clientId)) return; // cancelled
      useOutboxStore.getState().setStatus(pending.clientId, "failed");
      toast.error(getErrorMessage(error, i18n.t("chat.errors.notSent")));
    },
  });

  const queue = (content: Pick<PendingMessage, "body" | "voice" | "attachments">, replyTo: ReplyTo | null) => {
    const pending: PendingMessage = {
      clientId: uid(),
      conversationId,
      ...content,
      replyTo,
      createdAt: new Date().toISOString(),
      status: "sending",
    };
    useOutboxStore.getState().add(pending);
    mutation.mutate(pending);
  };

  return {
    send: (body: string, replyTo: ReplyTo | null) => queue({ body }, replyTo),
    sendVoice: (voice: VoiceRecording, replyTo: ReplyTo | null) => queue({ body: "", voice }, replyTo),
    sendAttachments: (body: string, attachments: Attachment[], replyTo: ReplyTo | null) => queue({ body, attachments }, replyTo),
    retry: (pending: PendingMessage) => {
      useOutboxStore.getState().setStatus(pending.clientId, "sending");
      mutation.mutate({ ...pending, status: "sending" });
    },
    /** Gives up on a failed message, or stops one whose files are still on their way. */
    discard: (pending: PendingMessage) => {
      useOutboxStore.getState().remove(pending.clientId);
      uploading.get(pending.clientId)?.abort();
      if (pending.attachments) discardUploads(pending.attachments);
    },
  };
}

/**
 * Keeps the text of a voice message: on the server, so it's on your other devices and can
 * be searched, or just on this device when the server can't be reached.
 */
export function useSaveTranscript(message: Message | undefined) {
  const queryClient = useQueryClient();

  return async (mediaId: number, transcript: Transcript) => {
    if (!message) return;
    updateHistory(queryClient, message.conversation_id, (messages) =>
      messages.map((m) =>
        m.id === message.id ? { ...m, media: m.media?.map((item) => (item.id === mediaId ? { ...item, transcript } : item)) } : m,
      ),
    );
    try {
      await saveTranscript(mediaId, transcript);
    } catch {
      rememberTranscript(message.id, transcript);
    }
  };
}

export function useEditMessage(conversationId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: string }) => editMessage(id, body),
    onSuccess: (message) => {
      updateHistory(queryClient, conversationId, (messages) =>
        messages.map((m) => (m.id === message.id ? message : m)),
      );
      patchConversation(queryClient, conversationId, (c) =>
        c.last_message?.id === message.id ? { ...c, last_message: message } : c,
      );
    },
    onError: (error) => toast.error(getErrorMessage(error, i18n.t("chat.errors.notSaved"))),
  });
}

export function useDeleteMessage(conversationId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteMessage(id),
    onSuccess: (_, id) => {
      updateHistory(queryClient, conversationId, (messages) => messages.filter((m) => m.id !== id));
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error, i18n.t("chat.errors.notDeleted"))),
  });
}

/** The reactions after one person chooses an emoji (or takes theirs back, with null). */
function withReaction(reactions: MessageReaction[], person: PublicUser, emoji: string | null): MessageReaction[] {
  const others = reactions
    .map((reaction) => {
      const users = reaction.users.filter((user) => user.id !== person.id);
      return { ...reaction, users, count: users.length };
    })
    .filter((reaction) => reaction.count > 0);

  if (!emoji) return others;
  return others.some((reaction) => reaction.emoji === emoji)
    ? others.map((r) => (r.emoji === emoji ? { ...r, users: [...r.users, person], count: r.count + 1 } : r))
    : [...others, { emoji, count: 1, users: [person] }];
}

/**
 * Your reaction to a message: an emoji, or null to remove it. It shows immediately and is
 * put back if saving fails.
 */
export function useReactToMessage(conversationId: number) {
  const queryClient = useQueryClient();
  const setReactions = (id: number, reactions: MessageReaction[] | undefined) =>
    updateHistory(queryClient, conversationId, (messages) => messages.map((m) => (m.id === id ? { ...m, reactions } : m)));

  return useMutation({
    mutationFn: ({ message, emoji }: { message: Message; emoji: string | null }) => setReaction(message.id, emoji),
    onMutate: async ({ message, emoji }) => {
      // A check for new messages that is already on its way would undo the change.
      await queryClient.cancelQueries({ queryKey: messageKeys.poll(conversationId) });
      const me = useAuthStore.getState().user;
      if (me) setReactions(message.id, withReaction(message.reactions ?? [], me, emoji));
      return { previous: message.reactions };
    },
    onSuccess: (updated) => setReactions(updated.id, updated.reactions),
    onError: (error, { message }, context) => {
      setReactions(message.id, context?.previous);
      toast.error(getErrorMessage(error, i18n.t("chat.reactions.failed")));
    },
  });
}

/**
 * Marks the conversation read while it's on screen and new messages come in, up to the
 * newest message shown (so a message that arrives meanwhile isn't marked seen unseen).
 */
export function useMarkAsRead(conversationId: number, latestIncomingId: number | undefined, unreadCount: number) {
  const queryClient = useQueryClient();
  const visible = useDocumentVisible();
  const lastMarked = useRef(0);

  useEffect(() => {
    if (!visible || !latestIncomingId) return;
    if (latestIncomingId <= lastMarked.current && unreadCount === 0) return;

    lastMarked.current = latestIncomingId;
    markAsRead(conversationId, latestIncomingId)
      .then(() => patchConversation(queryClient, conversationId, (c) => ({ ...c, unread_count: 0 })))
      .catch(() => {
        lastMarked.current = 0; // try again next time
      });
  }, [conversationId, latestIncomingId, unreadCount, visible, queryClient]);
}
