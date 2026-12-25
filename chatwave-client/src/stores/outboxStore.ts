import { create } from "zustand";
import type { Attachment } from "../lib/attachments";
import type { ReplyTo } from "../types/message";

/** A finished recording, ready to send. */
export interface VoiceRecording {
  blob: Blob;
  durationMs: number;
  /** Loudness over time, 0 to 100. */
  waveform: number[];
}

/** A message shown immediately while it is being sent (or after sending failed). */
export interface PendingMessage {
  clientId: string;
  conversationId: number;
  /** Empty for a voice message; the caption with attachments. */
  body: string;
  voice?: VoiceRecording;
  attachments?: Attachment[];
  replyTo: ReplyTo | null;
  createdAt: string;
  status: "sending" | "failed";
}

interface OutboxState {
  pending: PendingMessage[];
  /** How much of each message's files has been sent, 0 to 1. */
  progress: Record<string, number>;
  add: (message: PendingMessage) => void;
  setStatus: (clientId: string, status: PendingMessage["status"]) => void;
  setProgress: (clientId: string, progress: number) => void;
  remove: (clientId: string) => void;
}

export const useOutboxStore = create<OutboxState>((set) => ({
  pending: [],
  progress: {},
  add: (message) => set((state) => ({ pending: [...state.pending, message] })),
  setStatus: (clientId, status) =>
    set((state) => ({
      pending: state.pending.map((m) => (m.clientId === clientId ? { ...m, status } : m)),
    })),
  setProgress: (clientId, progress) => set((state) => ({ progress: { ...state.progress, [clientId]: progress } })),
  remove: (clientId) =>
    set((state) => {
      const progress = { ...state.progress };
      delete progress[clientId];
      return { pending: state.pending.filter((m) => m.clientId !== clientId), progress };
    }),
}));
