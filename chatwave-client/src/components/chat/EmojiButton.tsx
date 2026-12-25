import { useState } from "react";
import { Popover } from "radix-ui";
import { Smile } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EmojiPanel } from "./EmojiPanel";

/** Adds emoji to what you're writing. It stays open, so you can pick several. */
export function EmojiButton({ onPick, onClose, className }: { onPick: (emoji: string) => void; onClose: () => void; className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" aria-label={t("chat.emoji.add")} title={t("chat.emoji.add")} className={className}>
          <Smile className="size-5" aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="end"
          sideOffset={14}
          collisionPadding={12}
          aria-label={t("chat.emoji.add")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClose();
          }}
          className="z-50 w-[21.5rem] max-w-[calc(100vw-1.5rem)] origin-(--radix-popover-content-transform-origin) animate-pop rounded-3xl border border-line bg-surface p-1.5 shadow-pop outline-none"
        >
          <EmojiPanel onPick={onPick} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
