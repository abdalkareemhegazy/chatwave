import { Check, CheckCheck, Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { MessageStatus } from "../../types/message";

/**
 * Ticks for your own messages: one for sent, two for delivered, two in blue for seen (a
 * clock while it's still on its way). The status is also spelled out for screen readers.
 */
export function MessageStatusIcon({ status, className }: { status: MessageStatus | "sending"; className?: string }) {
  const { t } = useTranslation();
  const Icon = status === "sending" ? Clock3 : status === "sent" ? Check : CheckCheck;

  return (
    <span className={cn("inline-flex shrink-0", status === "seen" && "text-seen", className)} title={t(`status.${status}`)}>
      <Icon aria-hidden="true" strokeWidth={2.25} className={status === "sending" ? "size-3" : "size-4"} />
      <span className="sr-only">{t(`status.${status}`)}</span>
    </span>
  );
}
