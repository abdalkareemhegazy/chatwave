import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { forwardMessage, getPins, getStarred, hideMessage, setPinned, setStarred } from "../api/actions";
import { getErrorMessage } from "../lib/errors";
import type { Message } from "../types/message";
import { conversationKeys } from "./useConversations";
import { updateHistory } from "./useMessages";

export const actionKeys = {
  pins: (conversationId: number) => ["pins", conversationId] as const,
  starred: ["starred"] as const,
};

export function usePins(conversationId: number) {
  return useQuery({
    queryKey: actionKeys.pins(conversationId),
    queryFn: ({ signal }) => getPins(conversationId, signal),
    staleTime: 60_000,
  });
}

export function useStarred(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: actionKeys.starred,
    queryFn: ({ pageParam, signal }) => getStarred(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
    enabled,
  });
}

export function useMessageActions() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const show = (message: Message) =>
    updateHistory(queryClient, message.conversation_id, (messages) => messages.map((m) => (m.id === message.id ? message : m)));
  const failed = (error: unknown) => toast.error(getErrorMessage(error, t("chat.actions.failed")));

  const star = useMutation({
    mutationFn: (message: Message) => setStarred(message.id, !message.is_starred),
    onSuccess: (message) => {
      show(message);
      toast.success(t(message.is_starred ? "chat.actions.starred" : "chat.actions.unstarred"), { id: "message-action" });
      void queryClient.invalidateQueries({ queryKey: actionKeys.starred });
    },
    onError: failed,
  });

  const pin = useMutation({
    mutationFn: (message: Message) => setPinned(message.id, !message.pinned_at),
    onSuccess: (message) => {
      show(message);
      toast.success(t(message.pinned_at ? "chat.actions.pinned" : "chat.actions.unpinned"), { id: "message-action" });
      void queryClient.invalidateQueries({ queryKey: actionKeys.pins(message.conversation_id) });
    },
    onError: failed,
  });

  const hide = useMutation({
    mutationFn: (message: Message) => hideMessage(message.id),
    onSuccess: (_, message) => {
      updateHistory(queryClient, message.conversation_id, (messages) => messages.filter((m) => m.id !== message.id));
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
      void queryClient.invalidateQueries({ queryKey: actionKeys.pins(message.conversation_id) });
      void queryClient.invalidateQueries({ queryKey: actionKeys.starred });
    },
    onError: failed,
  });

  const forward = useMutation({
    mutationFn: ({ message, to }: { message: Message; to: number[] }) => forwardMessage(message.id, to),
    onSuccess: (messages) => {
      for (const message of messages) {
        updateHistory(queryClient, message.conversation_id, (list, page) =>
          page === 0 && !list.some((m) => m.id === message.id) ? [message, ...list] : list,
        );
      }
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
      toast.success(t("chat.forward.done", { count: messages.length }), { id: "message-action" });
    },
    onError: failed,
  });

  return { star, pin, hide, forward };
}
