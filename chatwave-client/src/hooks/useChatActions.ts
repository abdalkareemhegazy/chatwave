import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { clearChat, updateChatSettings, type ChatSettings } from "../api/actions";
import { getErrorMessage } from "../lib/errors";
import type { Conversation } from "../types/conversation";
import { conversationKeys, upsertConversation } from "./useConversations";
import { messageKeys } from "./useMessages";

/** Pinning, muting, archiving and clearing chats, for yourself. */
export function useChatActions() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const failed = (error: unknown) => toast.error(getErrorMessage(error, t("chat.actions.failed")));

  const update = useMutation({
    mutationFn: ({ id, ...settings }: { id: number } & ChatSettings) => updateChatSettings(id, settings),
    onSuccess: (conversation) => upsertConversation(queryClient, conversation),
    onError: failed,
  });

  const clear = useMutation({
    mutationFn: ({ id, hide }: { id: number; hide: boolean }) => clearChat(id, hide),
    onSuccess: async (_, { id, hide }) => {
      if (hide) {
        queryClient.setQueryData<Conversation[]>(conversationKeys.all, (list) => list?.filter((c) => c.id !== id));
      }
      await queryClient.resetQueries({ queryKey: messageKeys.history(id) });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["pins", id] });
      void queryClient.invalidateQueries({ queryKey: ["shared-media", id] });
      void queryClient.invalidateQueries({ queryKey: ["starred"] });
    },
    onError: failed,
  });

  return { update, clear };
}
