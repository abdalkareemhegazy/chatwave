import { useLayoutEffect, type KeyboardEvent, type RefObject } from "react";
import { Check, Pencil, Reply, SendHorizontal, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn, isTouchDevice } from "../../lib/utils";
import type { Message } from "../../types/message";
import { IconButton } from "../ui/IconButton";

export const MAX_MESSAGE_LENGTH = 5000;

/** The box grows with the text up to this height (about eight lines), then scrolls. */
const MAX_HEIGHT = 216;

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  /** Arrow Up in an empty box edits your last message. */
  onEditLast: () => void;
  replyTo: Message | null;
  editing: Message | null;
  meId?: number;
  placeholder: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

/** The message box: an island floating over the conversation, lit up while you type. */
export function Composer({
  value,
  onChange,
  onSubmit,
  onCancel,
  onEditLast,
  replyTo,
  editing,
  meId,
  placeholder,
  textareaRef,
}: ComposerProps) {
  const { t } = useTranslation();
  const canSend = value.trim().length > 0 && value.length <= MAX_MESSAGE_LENGTH;
  const remaining = MAX_MESSAGE_LENGTH - value.length;
  const context = editing ?? replyTo;

  // Grow with the text. scrollHeight leaves out any borders, so add them back; without
  // that the box could be a little short and Windows would show a scrollbar when empty.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const borders = el.offsetHeight - el.clientHeight;
    const needed = el.scrollHeight + borders;
    el.style.height = `${Math.min(needed, MAX_HEIGHT)}px`;
    el.style.overflowY = needed > MAX_HEIGHT ? "auto" : "hidden";
  }, [value, textareaRef]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return; // e.g. picking a character in an IME
    if (event.key === "Enter" && !event.shiftKey && !isTouchDevice()) {
      event.preventDefault();
      if (canSend) onSubmit();
    } else if (event.key === "Escape" && context) {
      event.preventDefault();
      onCancel();
    } else if (event.key === "ArrowUp" && value === "" && !editing) {
      event.preventDefault();
      onEditLast();
    }
  };

  return (
    <div className="shrink-0 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-5 md:pb-4 lg:px-7">
      <div
        className={cn(
          "rounded-[1.75rem] bg-surface p-1.5 shadow-pop ring-1 ring-line transition-shadow duration-300",
          remaining < 0 ? "ring-2 ring-danger/70" : "focus-within:ring-2 focus-within:ring-primary/50",
        )}
      >
        {context && (
          <div className="mb-1 flex animate-rise items-center gap-3 rounded-[1.375rem] bg-primary-soft py-2 ps-3.5 pe-1.5">
            {editing ? (
              <Pencil className="size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <Reply className="size-4 shrink-0 text-primary rtl:-scale-x-100" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1 border-s-2 border-primary ps-2.5">
              <p className="text-xs font-bold text-primary">
                {editing
                  ? t("chat.composer.editing")
                  : replyTo?.sender.id === meId
                    ? t("chat.composer.replyingToSelf")
                    : t("chat.composer.replyingTo", { name: replyTo?.sender.name })}
              </p>
              <p dir="auto" className="truncate text-sm text-fg-muted">
                {context.body}
              </p>
            </div>
            <IconButton
              icon={X}
              size="sm"
              label={editing ? t("chat.composer.cancelEdit") : t("chat.composer.cancelReply")}
              onClick={onCancel}
            />
          </div>
        )}

        <form
          className="flex items-end gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSend) onSubmit();
          }}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={t("chat.composer.label")}
            dir="auto"
            className="scrollbar-thin min-h-11 flex-1 resize-none overflow-y-hidden bg-transparent px-3.5 py-2.5 text-base leading-6 text-fg outline-none placeholder:text-fg-subtle md:text-[0.9375rem]"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label={editing ? t("chat.composer.save") : t("chat.composer.send")}
            title={editing ? t("chat.composer.save") : t("chat.composer.sendShort")}
            className={cn(
              "bg-action grid size-11 shrink-0 place-items-center rounded-full text-white shadow-glow transition-[box-shadow,transform,filter,background-color,color] duration-200 outline-none",
              "hover:shadow-glow-lg hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-90",
              "disabled:bg-fg/8 disabled:bg-none disabled:text-fg-subtle disabled:shadow-none",
            )}
          >
            {editing ? (
              <Check className="size-5" aria-hidden="true" />
            ) : (
              <SendHorizontal className="size-5 rtl:-scale-x-100" aria-hidden="true" />
            )}
          </button>
        </form>
      </div>

      {remaining < 500 && (
        <p className={cn("mt-1.5 px-4 text-end text-xs font-medium", remaining < 0 ? "text-danger" : "text-fg-subtle")} aria-live="polite">
          {remaining < 0
            ? t("chat.composer.charsOver", { count: -remaining })
            : t("chat.composer.charsLeft", { count: remaining })}
        </p>
      )}
    </div>
  );
}
