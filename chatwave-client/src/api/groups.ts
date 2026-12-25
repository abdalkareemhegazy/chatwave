import api from "../lib/axios";
import type { Conversation, GroupMember, GroupRole } from "../types/conversation";

const conversationOf = (res: { data: { conversation: Conversation } }) => res.data.conversation;

export const createGroup = (data: { name: string; description: string; user_ids: number[] }): Promise<Conversation> =>
  api.post("/groups", data).then(conversationOf);

export const updateGroup = (id: number, data: { name?: string; description?: string | null }): Promise<Conversation> =>
  api.patch(`/conversations/${id}/group`, data).then(conversationOf);

export const updateGroupSettings = (id: number, data: { only_admins_send?: boolean; only_admins_edit?: boolean }): Promise<Conversation> =>
  api.patch(`/conversations/${id}/group/settings`, data).then(conversationOf);

/** Null removes the photo. */
export function setGroupPhoto(id: number, photo: File | null): Promise<Conversation> {
  if (!photo) return api.delete(`/conversations/${id}/group/avatar`).then(conversationOf);
  const form = new FormData();
  form.append("avatar", photo);
  return api.post(`/conversations/${id}/group/avatar`, form).then(conversationOf);
}

/** `invite` is the code of the invite link, for admins. */
export async function getMembers(id: number, signal?: AbortSignal): Promise<{ members: GroupMember[]; invite: string | null }> {
  const res = await api.get(`/conversations/${id}/members`, { signal });
  return res.data;
}

export const addMembers = (id: number, userIds: number[]): Promise<Conversation> =>
  api.post(`/conversations/${id}/members`, { user_ids: userIds }).then(conversationOf);

export const setMemberRole = (id: number, userId: number, role: GroupRole): Promise<Conversation> =>
  api.patch(`/conversations/${id}/members/${userId}`, { role }).then(conversationOf);

export const removeMember = (id: number, userId: number): Promise<Conversation> =>
  api.delete(`/conversations/${id}/members/${userId}`).then(conversationOf);

/** A new invite link (the one before stops working), or none. */
export async function setInvite(id: number, on: boolean): Promise<string | null> {
  const res = on ? await api.post(`/conversations/${id}/group/invite`) : await api.delete(`/conversations/${id}/group/invite`);
  return res.data.invite;
}

export interface Invite {
  conversation_id: number;
  name: string;
  description: string | null;
  avatar: string | null;
  members_count: number;
  is_member: boolean;
}

export async function getInvite(token: string, signal?: AbortSignal): Promise<Invite> {
  const res = await api.get(`/invites/${encodeURIComponent(token)}`, { signal });
  return res.data.group;
}

export const joinGroup = (token: string): Promise<Conversation> => api.post(`/invites/${encodeURIComponent(token)}/join`).then(conversationOf);
