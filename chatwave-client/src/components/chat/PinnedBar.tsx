import { useState } from "react";
import { Pin, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMessageActions, usePins } from "../../hooks/useMessageActions";
import { cn, formatNumber } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { IconButton } from "../ui/IconButton";
import { MessageSnippet } from "./MessageSnippet";

/**
 * A chat's pinned messages, under its name. Selecting it goes to the message, and shows the
 * next one for the next time.
 */
export function PinnedBar({ conversationId, canUnpin, onGoTo }: { conversationId: number; canUnpin: boolean; onGoTo: (messageId: number) => void }) {
  const { t } = useTranslation();
  const { data: pins } = usePins(conversationId);
  const { pin } = useMessageActions();
  const allowed = useAuthStore(selectCan("messages.pin"));
  const [index, setIndex] = useState(0);
  if (!pins?.length) return null;
  const current = pins[index % pins.length];

  return (
    <div className="flex shrink-0 animate-fade-in items-center gap-1 border-b border-line bg-surface pe-3">
      <button
        type="button"
        onClick={() => {
          onGoTo(current.id);
          setIndex((i) => (i + 1) % pins.length);
        }}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2 text-start outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:px-5"
      >
        {pins.length > 1 ? (
          <span className="flex h-8 w-1 shrink-0 flex-col gap-0.5" aria-hidden="true">
            {pins.map((message) => (
              <span key={message.id} className={cn("w-full flex-1 rounded-full", message.id === current.id ? "bg-primary" : "bg-primary/25")} />
            ))}
          </span>
        ) : (
          <Pin className="size-4 shrink-0 text-primary" aria-hidden="true" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[0.8125rem] leading-snug font-medium text-primary">
            {pins.length > 1
              ? t("chat.pins.titleMany", { index: formatNumber((index % pins.length) + 1), total: formatNumber(pins.length) })
              : t("chat.pins.title")}
          </span>
          <span className="block text-sm leading-snug text-fg-muted">
            <MessageSnippet message={current} />
          </span>
        </span>
      </button>
      {canUnpin && allowed && <IconButton icon={X} size="sm" label={t("chat.actions.unpin")} disabled={pin.isPending} onClick={() => pin.mutate(current)} />}
    </div>
  );
}
