import api from "../lib/axios";
import type { Conversation } from "../types/conversation";
import type { Message } from "../types/message";
import type { PublicUser } from "../types/user";

export interface MessageInfo {
  user: PublicUser;
  status: "sent" | "delivered" | "seen";
}

export async function forwardMessage(messageId: number, conversationIds: number[]): Promise<Message[]> {
  const res = await api.post(`/messages/${messageId}/forward`, { conversation_ids: conversationIds });
  return res.data.messages;
}

export async function setStarred(messageId: number, starred: boolean): Promise<Message> {
  const res = starred ? await api.put(`/messages/${messageId}/star`) : await api.delete(`/messages/${messageId}/star`);
  return res.data.message;
}

export async function getStarred(cursor: string | null, signal?: AbortSignal): Promise<{ messages: Message[]; next_cursor: string | null }> {
  const res = await api.get("/starred", { params: cursor ? { cursor } : {}, signal });
  return res.data;
}

export async function setPinned(messageId: number, pinned: boolean): Promise<Message> {
  const res = pinned ? await api.put(`/messages/${messageId}/pin`) : await api.delete(`/messages/${messageId}/pin`);
  return res.data.message;
}

export async function getPins(conversationId: number, signal?: AbortSignal): Promise<Message[]> {
  const res = await api.get(`/conversations/${conversationId}/pins`, { signal });
  return res.data.messages;
}

/** Deletes a message just for you. */
export async function hideMessage(messageId: number): Promise<void> {
  await api.post(`/messages/${messageId}/hide`);
}

export async function getMessageInfo(messageId: number, signal?: AbortSignal): Promise<MessageInfo[]> {
  const res = await api.get(`/messages/${messageId}/info`, { signal });
  return res.data.people;
}

export interface ChatSettings {
  pinned?: boolean;
  archived?: boolean;
  /** Null turns sound back on. */
  muted_until?: string | null;
}

export async function updateChatSettings(conversationId: number, settings: ChatSettings): Promise<Conversation> {
  const res = await api.patch(`/conversations/${conversationId}/settings`, settings);
  return res.data.conversation;
}

/** Removes the messages so far, just for you; "hide" takes the chat off your list as well. */
export async function clearChat(conversationId: number, hide: boolean): Promise<void> {
  await api.delete(`/conversations/${conversationId}/history`, { data: { hide } });
}
