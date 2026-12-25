import { useState } from "react";
import { AlertDialog, DropdownMenu } from "radix-ui";
import { Archive, ArchiveRestore, Bell, BellOff, ChevronDown, Eraser, Pin, PinOff, Trash2 } from "lucide-react";
import { useMatch, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useChatActions } from "../../hooks/useChatActions";
import { isMuted } from "../../lib/chatList";
import { cn } from "../../lib/utils";
import type { Conversation } from "../../types/conversation";
import { Button } from "../ui/Button";
import { alertContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { menuContent, menuItem, menuItemDanger, menuLabel, menuSeparator } from "../ui/menuStyles";

const HOUR = 3_600_000;
const MUTES = [
  { label: "chat.organize.mute8h", ms: 8 * HOUR },
  { label: "chat.organize.mute1w", ms: 7 * 24 * HOUR },
  { label: "chat.organize.muteAlways", ms: null },
] as const;

/** Pin, mute, archive, clear or delete a chat, for yourself. */
export function ChatMenu({ conversation, open, onOpenChange }: { conversation: Conversation; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { update, clear } = useChatActions();
  const navigate = useNavigate();
  const isOpenChat = useMatch(`/chat/${conversation.id}/*`) !== null;
  const [confirming, setConfirming] = useState<"clear" | "delete" | null>(null);
  const { id } = conversation;
  const muted = isMuted(conversation);
  const name = conversation.name ?? t("common.unknown");

  return (
    <>
      <DropdownMenu.Root open={open} onOpenChange={onOpenChange}>
        <DropdownMenu.Trigger
          aria-label={t("chat.organize.menu", { name })}
          title={t("chat.bubble.more")}
          className="grid size-7 place-items-center rounded-full bg-surface text-fg-muted shadow-soft ring-1 ring-line outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown className="size-4" aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={12} className={menuContent}>
            <DropdownMenu.Item className={menuItem} onSelect={() => update.mutate({ id, pinned: !conversation.pinned_at })}>
              {conversation.pinned_at ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
              {t(conversation.pinned_at ? "chat.organize.unpin" : "chat.organize.pin")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItem} onSelect={() => update.mutate({ id, archived: !conversation.archived_at })}>
              {conversation.archived_at ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
              {t(conversation.archived_at ? "chat.organize.unarchive" : "chat.organize.archive")}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className={menuSeparator} />
            {muted ? (
              <DropdownMenu.Item className={menuItem} onSelect={() => update.mutate({ id, muted_until: null })}>
                <Bell aria-hidden="true" />
                {t("chat.organize.unmute")}
              </DropdownMenu.Item>
            ) : (
              <>
                <DropdownMenu.Label className={menuLabel}>{t("chat.organize.mute")}</DropdownMenu.Label>
                {MUTES.map(({ label, ms }) => (
                  <DropdownMenu.Item
                    key={label}
                    className={menuItem}
                    onSelect={() => update.mutate({ id, muted_until: ms === null ? "2099-01-01T00:00:00Z" : new Date(Date.now() + ms).toISOString() })}
                  >
                    <BellOff aria-hidden="true" />
                    {t(label)}
                  </DropdownMenu.Item>
                ))}
              </>
            )}
            <DropdownMenu.Separator className={menuSeparator} />
            <DropdownMenu.Item className={menuItem} onSelect={() => setConfirming("clear")}>
              <Eraser aria-hidden="true" />
              {t("chat.organize.clear")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={cn(menuItem, menuItemDanger)} onSelect={() => setConfirming("delete")}>
              <Trash2 aria-hidden="true" />
              {t("chat.organize.delete")}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <AlertDialog.Root open={confirming !== null} onOpenChange={(next) => !next && setConfirming(null)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className={dialogOverlay} />
          <AlertDialog.Content className={`${alertContent} max-w-sm`}>
            <AlertDialog.Title className={dialogTitle}>
              {t(confirming === "delete" ? "chat.organize.deleteTitle" : "chat.organize.clearTitle", { name })}
            </AlertDialog.Title>
            <AlertDialog.Description className={dialogDescription}>
              {t(confirming === "delete" ? "chat.organize.deleteBody" : "chat.organize.clearBody")}
            </AlertDialog.Description>
            <div className="mt-7 flex justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <Button variant="secondary">{t("common.cancel")}</Button>
              </AlertDialog.Cancel>
              <Button
                variant="danger"
                loading={clear.isPending}
                onClick={() => {
                  const hide = confirming === "delete";
                  clear.mutate(
                    { id, hide },
                    {
                      onSuccess: () => {
                        setConfirming(null);
                        if (hide && isOpenChat) navigate("/chat");
                      },
                    },
                  );
                }}
              >
                {t(confirming === "delete" ? "common.delete" : "chat.organize.clearConfirm")}
              </Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}
