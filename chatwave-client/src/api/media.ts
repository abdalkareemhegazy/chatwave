import api from "../lib/axios";
import type { Message } from "../types/message";

export type SharedKind = "media" | "files" | "voice";

/** The small picture of a photo or video. */
export async function getThumbnail(mediaId: number, signal?: AbortSignal): Promise<Blob> {
  const res = await api.get(`/media/${mediaId}/thumbnail`, { responseType: "blob", signal });
  return res.data;
}

/** Temporary addresses that work without a sign-in: for playing a video, and for saving a file. */
export async function getMediaLinks(mediaId: number, signal?: AbortSignal): Promise<{ url: string; download_url: string }> {
  const res = await api.get(`/media/${mediaId}/link`, { signal });
  return res.data;
}

/** Messages with photos and videos, files or voice messages in a chat, newest first. */
export async function getSharedMedia(
  conversationId: number,
  kind: SharedKind,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<{ messages: Message[]; next_cursor: string | null }> {
  const res = await api.get(`/conversations/${conversationId}/media`, { params: { kind, ...(cursor && { cursor }) }, signal });
  return res.data;
}
