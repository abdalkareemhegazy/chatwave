import api from '../lib/axios';
import type { Message, Receipts } from '../types/message';

export interface MessagePage {
  messages: Message[];
  next_cursor: string | null;
  /** How far the other person has got (private chats; null where status isn't shown). */
  receipts?: Receipts | null;
}

/** One page of history, newest first. Pass next_cursor to get older messages. */
export async function getMessages(
  conversationId: number,
  cursor?: string | null,
  signal?: AbortSignal
): Promise<MessagePage> {
  const res = await api.get(`/conversations/${conversationId}/messages`, {
    params: cursor ? { cursor } : {},
    signal,
  });
  return res.data;
}

export async function sendMessage(
  conversationId: number,
  data: { body: string; reply_to_id?: number | null }
): Promise<Message> {
  const res = await api.post(`/conversations/${conversationId}/messages`, data);
  return res.data.message;
}

/** A voice message: the recording, its length, and its loudness over time (0 to 100). */
export async function sendVoiceMessage(
  conversationId: number,
  data: { audio: Blob; durationMs: number; waveform: number[]; reply_to_id?: number | null }
): Promise<Message> {
  const form = new FormData();
  form.append('audio', data.audio, `voice.${extensionOf(data.audio.type)}`);
  form.append('duration_ms', String(Math.max(1, Math.round(data.durationMs))));
  data.waveform.forEach((level) => form.append('waveform[]', String(level)));
  if (data.reply_to_id) form.append('reply_to_id', String(data.reply_to_id));

  const res = await api.post(`/conversations/${conversationId}/messages`, form);
  return res.data.message;
}

function extensionOf(mimeType: string): string {
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mp4') || mimeType.includes('aac')) return 'm4a';
  if (mimeType.includes('wav')) return 'wav';
  return 'webm';
}

/** A message's file (a voice recording). Private, so it's fetched with your sign-in. */
export async function getMedia(mediaId: number, signal?: AbortSignal): Promise<Blob> {
  const res = await api.get(`/media/${mediaId}`, { responseType: 'blob', signal });
  return res.data;
}

export async function editMessage(
  messageId: number,
  body: string
): Promise<Message> {
  const res = await api.put(`/messages/${messageId}`, { body });
  return res.data.message;
}

export async function deleteMessage(messageId: number): Promise<void> {
  await api.delete(`/messages/${messageId}`);
}

/** Your reaction to a message: one emoji, or null to take it back. Returns the message. */
export async function setReaction(messageId: number, emoji: string | null): Promise<Message> {
  const res = emoji
    ? await api.put(`/messages/${messageId}/reaction`, { emoji })
    : await api.delete(`/messages/${messageId}/reaction`);
  return res.data.message;
}

/** Marks messages read, up to the given one (the newest on screen). */
export async function markAsRead(conversationId: number, upToMessageId?: number): Promise<void> {
  await api.post(`/conversations/${conversationId}/read`, upToMessageId ? { message_id: upToMessageId } : {});
}
