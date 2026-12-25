import api from "../lib/axios";
import type { PublicUser } from "../types/user";

export type CallKind = "voice" | "video";

export interface Call {
  id: number;
  conversation_id: number;
  kind: CallKind;
  status: "ringing" | "ongoing" | "ended";
  side: "caller" | "callee";
  /** The other person. */
  person: PublicUser;
  /** The other app knows about it: it's ringing there. */
  is_reached: boolean;
  /** Which of your open apps is in the call. */
  device: string | null;
  answered_at: string | null;
}

/** What the other app has on: microphone, camera, screen. */
export interface CallMediaState {
  mic: boolean;
  camera: boolean;
  screen: boolean;
}

export type CallSignal =
  | { id: number; type: "offer" | "answer"; data: { sdp: string } }
  | { id: number; type: "candidates"; data: { candidates: RTCIceCandidateInit[] } }
  | { id: number; type: "state"; data: CallMediaState };

export interface CallUpdate {
  call: Call;
  signals: CallSignal[];
  ice_servers: RTCIceServer[];
  /** Hangs up without a login: for when the tab closes. */
  leave_url: string;
}

export async function startCall(conversationId: number, kind: CallKind, device: string): Promise<CallUpdate> {
  return (await api.post(`/conversations/${conversationId}/calls`, { kind, device })).data;
}

/** The call that's ringing or going on for you, on any device. */
export async function getCurrentCall(): Promise<CallUpdate | { call: null }> {
  return (await api.get("/calls/current")).data;
}

export async function getCall(id: number, device: string, after: number): Promise<CallUpdate> {
  return (await api.get(`/calls/${id}`, { params: { device, after } })).data;
}

export async function acceptCall(id: number, device: string): Promise<CallUpdate> {
  return (await api.post(`/calls/${id}/accept`, { device })).data;
}

export async function endCall(id: number): Promise<void> {
  await api.post(`/calls/${id}/end`);
}

export async function sendCallSignal(id: number, device: string, type: CallSignal["type"], data: object): Promise<void> {
  await api.post(`/calls/${id}/signals`, { type, data, device });
}
