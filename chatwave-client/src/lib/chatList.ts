import type { Conversation } from "../types/conversation";

export const isMuted = (conversation: Pick<Conversation, "muted_until">) =>
  conversation.muted_until !== null && new Date(conversation.muted_until).getTime() > Date.now();

/** Pinned chats first (the latest pinned on top), then by activity. */
export function sortChats(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => {
    if (a.pinned_at || b.pinned_at) return (b.pinned_at ?? "").localeCompare(a.pinned_at ?? "");
    return b.updated_at.localeCompare(a.updated_at) || b.id - a.id;
  });
}
