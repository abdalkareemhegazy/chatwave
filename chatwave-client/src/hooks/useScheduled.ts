import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { deleteScheduled, getScheduled, scheduleMessage, sendScheduledNow, updateScheduled } from "../api/scheduled";
import { getErrorMessage } from "../lib/errors";
import { conversationKeys } from "./useConversations";
import { messageKeys } from "./useMessages";

export const scheduledKey = (conversationId: number) => ["scheduled", conversationId] as const;

/** Looks again right when the next one is due: asking for them is what sends them. */
export function useScheduled(conversationId: number) {
  return useQuery({
    queryKey: scheduledKey(conversationId),
    queryFn: ({ signal }) => getScheduled(conversationId, signal),
    staleTime: 60_000,
    refetchInterval: (query) => {
      const next = query.state.data?.find((scheduled) => !scheduled.has_failed);
      if (!next) return false;
      return Math.min(60 * 60_000, Math.max(1000, +new Date(next.send_at) - Date.now() + 500));
    },
    refetchIntervalInBackground: true,
  });
}

export function useScheduledActions(conversationId: number) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: scheduledKey(conversationId) });
  const onError = (error: unknown) => {
    toast.error(getErrorMessage(error, t("scheduled.failed")));
    void refresh();
  };

  return {
    save: useMutation({
      mutationFn: ({ id, ...data }: { id: number | null; body: string; send_at: string }) => (id === null ? scheduleMessage(conversationId, data) : updateScheduled(id, data)),
      onSuccess: refresh,
      onError,
    }),
    sendNow: useMutation({
      mutationFn: sendScheduledNow,
      onSuccess: () => {
        void queryClient.refetchQueries({ queryKey: messageKeys.poll(conversationId), type: "active" });
        void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
        return refresh();
      },
      onError,
    }),
    remove: useMutation({ mutationFn: deleteScheduled, onSuccess: refresh, onError }),
  };
}
