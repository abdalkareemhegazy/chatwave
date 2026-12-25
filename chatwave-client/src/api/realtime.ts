import api from "../lib/axios";

export interface RealtimeConfig {
  enabled: boolean;
  key?: string;
  /** Null: the same address as the API. */
  host?: string | null;
  port?: number;
  secure?: boolean;
}

export type Activity = "typing" | "recording" | "idle";

export async function getRealtimeConfig(): Promise<RealtimeConfig> {
  return (await api.get("/realtime")).data;
}

/** "Typing…" for the other people in a conversation. */
export async function sendActivity(conversationId: number, activity: Activity): Promise<void> {
  await api.post(`/conversations/${conversationId}/activity`, { activity });
}

/** Permission to listen to a private channel. */
export async function authorizeChannel(channel: string, socketId: string): Promise<{ auth: string }> {
  return (await api.post("/broadcasting/auth", { channel_name: channel, socket_id: socketId })).data;
}
