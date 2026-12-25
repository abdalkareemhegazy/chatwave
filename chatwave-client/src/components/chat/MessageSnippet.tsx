import { ChartNoAxesColumn, File, Image, Mic, Phone, Video, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { snippetText, type Snippet } from "../../lib/snippet";
import { useAuthStore } from "../../stores/authStore";
import type { Message } from "../../types/message";

const ICONS: Partial<Record<Message["type"], LucideIcon>> = { audio: Mic, image: Image, video: Video, file: File, call: Phone, poll: ChartNoAxesColumn };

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
