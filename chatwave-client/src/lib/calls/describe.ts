import type { TFunction } from "i18next";
import type { CallSummary } from "../../types/message";
import { formatDuration } from "../voice/waveform";

/** A call in the chat: "Missed voice call", "Video call · 3:12". */
export function describeCall({ kind, outcome, seconds }: CallSummary, mine: boolean, t: TFunction): string {
  const video = kind === "video";
  const name = t(video ? "calls.video" : "calls.voice");
  if (outcome === "answered") return `${name} · \u2066${formatDuration(seconds * 1000)}\u2069`;
  if (outcome === "declined") return `${name} · ${t("calls.declined")}`;
  return mine ? `${name} · ${t("calls.noAnswer")}` : t(video ? "calls.missedVideo" : "calls.missedVoice");
}
