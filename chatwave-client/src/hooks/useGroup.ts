import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { leaveConversation } from "../api/conversations";
import { addMembers, getMembers, removeMember, setGroupPhoto, setInvite, setMemberRole, updateGroup, updateGroupSettings } from "../api/groups";
import { getErrorMessage } from "../lib/errors";
import type { Conversation, GroupRole } from "../types/conversation";
import { conversationKeys, upsertConversation } from "./useConversations";
import { messageKeys } from "./useMessages";

export const groupKeys = { members: (id: number) => ["group", id] as const };

export function useMembers(id: number, enabled = true) {
  return useQuery({
    queryKey: groupKeys.members(id),
    queryFn: ({ signal }) => getMembers(id, signal),
    enabled,
    // Changes are announced in real time; this is for when that's off.
    refetchInterval: 30_000,
  });
}

/** Changing a group and who's in it. */
export function useGroupActions(id: number) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const options = {
    onSuccess: (conversation: Conversation) => {
      upsertConversation(queryClient, conversation);
      void queryClient.invalidateQueries({ queryKey: groupKeys.members(id) });
      // The notice about it.
      void queryClient.refetchQueries({ queryKey: messageKeys.poll(id), type: "active" });
    },
    onError: (error: unknown) => toast.error(getErrorMessage(error, t("chat.actions.failed"))),
  };

  return {
    update: useMutation({ mutationFn: (data: { name: string; description: string }) => updateGroup(id, data), ...options }),
    settings: useMutation({ mutationFn: (data: Parameters<typeof updateGroupSettings>[1]) => updateGroupSettings(id, data), ...options }),
    photo: useMutation({ mutationFn: (photo: File | null) => setGroupPhoto(id, photo), ...options }),
    add: useMutation({ mutationFn: (userIds: number[]) => addMembers(id, userIds), ...options }),
    role: useMutation({ mutationFn: ({ userId, role }: { userId: number; role: GroupRole }) => setMemberRole(id, userId, role), ...options }),
    remove: useMutation({ mutationFn: (userId: number) => removeMember(id, userId), ...options }),
    invite: useMutation({
      mutationFn: (on: boolean) => setInvite(id, on),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: groupKeys.members(id) }),
      onError: options.onError,
    }),
    leave: useMutation({
      mutationFn: () => leaveConversation(id),
      onSuccess: () => queryClient.setQueryData<Conversation[]>(conversationKeys.all, (list) => list?.filter((c) => c.id !== id)),
      onError: options.onError,
    }),
  };
}
