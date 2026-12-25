import { useState } from "react";
import { Popover } from "radix-ui";
import { Plus, SmilePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { EmojiPanel } from "./EmojiPanel";
import { IconButton } from "../ui/IconButton";

/** The first row: what people reach for most. */
const FAVORITES = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const MORE = [
  "🎉", "🔥", "👏", "💯", "✅", "👀", "🤔", "😍",
  "🥳", "😎", "😊", "😅", "🤣", "😉", "😘", "🤗",
  "🤝", "💪", "🙌", "👌", "✌️", "🤞", "😴", "😬",
  "😭", "😡", "👎", "💔", "⭐", "✨", "🚀",
];

/**
 * The button on a message that opens the emoji to react with. Choosing the emoji you
 * already reacted with takes your reaction back.
 */
export function ReactionPicker({
  current,
  onPick,
  onOpenChange,
  align,
}: {
  /** The emoji this person has already reacted with, if any. */
  current: string | null;
  onPick: (emoji: string | null) => void;
  onOpenChange?: (open: boolean) => void;
  align: "start" | "end";
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);

  const change = (next: boolean) => {
    setOpen(next);
    if (next) setAll(false);
    onOpenChange?.(next);
  };

  const choice = (emoji: string, large = false) => (
    <button
      key={emoji}
      type="button"
      aria-label={emoji}
      aria-pressed={emoji === current}
      onClick={() => {
        onPick(emoji === current ? null : emoji);
        change(false);
      }}
      className={cn(
        "grid place-items-center rounded-xl leading-none outline-none transition-[transform,background-color] duration-150 ease-(--ease-spring)",
        "hover:scale-125 hover:bg-fg/8 focus-visible:bg-fg/8 focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
        large ? "size-11 text-[1.625rem]" : "size-9 text-xl",
        emoji === current && "bg-primary-soft ring-1 ring-primary/40",
      )}
    >
      <span aria-hidden="true">{emoji}</span>
    </button>
  );

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger asChild>
        <IconButton icon={SmilePlus} label={t("chat.reactions.add")} size="sm" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align={align}
          sideOffset={8}
          collisionPadding={12}
          aria-label={t("chat.reactions.choose")}
          className="z-50 w-[19.5rem] max-w-[calc(100vw-1.5rem)] origin-(--radix-popover-content-transform-origin) animate-pop rounded-3xl border border-line bg-surface/95 p-2.5 shadow-pop outline-none backdrop-blur-xl"
        >
          {all ? (
            <EmojiPanel
              onPick={(emoji) => {
                onPick(emoji);
                change(false);
              }}
            />
          ) : (
            <>
              <div className="flex justify-between">{FAVORITES.map((emoji) => choice(emoji, true))}</div>
              <div className="mt-2 grid grid-cols-8 border-t border-line/80 pt-2">
                {MORE.map((emoji) => choice(emoji))}
                <button
                  type="button"
                  onClick={() => setAll(true)}
                  aria-label={t("chat.emoji.all")}
                  title={t("chat.emoji.all")}
                  className="grid size-9 place-items-center rounded-xl text-fg-muted outline-none transition-colors hover:bg-fg/8 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="size-5" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
