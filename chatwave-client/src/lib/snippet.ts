import type { TFunction } from "i18next";
import type { CallSummary, GroupEvent, Message, MessageMedia } from "../types/message";
import { describeCall } from "./calls/describe";
import { describeEvent } from "./groupEvents";

export interface Snippet {
  type?: Message["type"];
  body: string | null;
  media?: MessageMedia[];
  event?: GroupEvent | null;
  call?: CallSummary | null;
  sender?: { id: number; name: string };
}

/** A message in a few words: its text, or what it is ("Photo", "Voice message"). */
export function snippetText({ type, body, media, event, call, sender }: Snippet, meId: number | undefined, t: TFunction): string {
  if (body) return body;
  if (event) return describeEvent(event, sender, meId, t);
  if (call) return describeCall(call, sender?.id === meId, t);
  const count = media?.length ?? 1;
  switch (type) {
    case "audio":
      return t("chat.voice.label");
    case "image":
      if (count === 1) return t("chat.media.photo");
      return media?.some((item) => item.kind === "video") ? t("chat.media.mixed", { count }) : t("chat.media.photos", { count });
    case "video":
      return count === 1 ? t("chat.media.video") : t("chat.media.videos", { count });
    case "file":
      return count === 1 ? (media?.[0].file_name ?? t("chat.media.file")) : t("chat.media.files", { count });
    default:
      return "";
  }
}
