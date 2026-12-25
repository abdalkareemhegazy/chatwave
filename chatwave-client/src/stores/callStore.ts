import { create } from "zustand";
import type { Call, CallMediaState } from "../api/calls";

export type CallPhase =
  /** Someone is calling you. */
  | "incoming"
  /** You're calling: waiting for an answer. */
  | "calling"
  | "connecting"
  | "connected"
  /** The connection dropped and is being repaired. */
  | "reconnecting"
  | "ended";

export type EndReason = "ended" | "no-answer" | "failed";

interface CallState {
  /** The call on this screen (see lib/calls/call.ts, which runs it). */
  call: Call | null;
  phase: CallPhase;
  endReason: EndReason;
  mine: CallMediaState;
  theirs: CallMediaState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  connectedAt: number | null;
  minimized: boolean;
  captions: boolean;
}

export const NO_CALL: CallState = {
  call: null,
  phase: "ended",
  endReason: "ended",
  mine: { mic: true, camera: false, screen: false },
  theirs: { mic: true, camera: false, screen: false },
  localStream: null,
  remoteStream: null,
  connectedAt: null,
  minimized: false,
  captions: false,
};

export const useCallStore = create<CallState>(() => NO_CALL);
