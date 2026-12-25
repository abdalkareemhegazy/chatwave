import { ChartNoAxesColumn, File, Image, Mic, Phone, Video, type LucideIcon } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { describeEvent } from "../../lib/groupEvents";
import { useAuthStore } from "../../stores/authStore";
import { describeCall } from "../../lib/calls/describe";
import type { CallSummary, GroupEvent, Message, MessageMedia } from "../../types/message";

interface Snippet {
  type?: Message["type"];
  body: string | null;
  media?: MessageMedia[];
  event?: GroupEvent | null;
  call?: CallSummary | null;
  sender?: { id: number; name: string };
}

const ICONS: Partial<Record<Message["type"], LucideIcon>> = { audio: Mic, image: Image, video: Video, file: File, call: Phone, poll: ChartNoAxesColumn };

function snippetText({ type, body, media, event, call, sender }: Snippet, meId: number | undefined, t: TFunction): string {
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

/** A message in one or two lines: its text, or what it is ("Photo", "Voice message"). */
export function MessageSnippet({ message, className }: { message: Snippet; className?: string }) {
  const { t } = useTranslation();
  const meId = useAuthStore((s) => s.user?.id);
  const Icon = message.type && ICONS[message.type];
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
      <span dir="auto" className={cn("min-w-0", className ?? "truncate")}>
        {snippetText(message, meId, t)}
      </span>
    </span>
  );
}
