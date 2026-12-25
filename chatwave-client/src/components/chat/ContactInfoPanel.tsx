import { useState } from "react";
import { AlertDialog } from "radix-ui";
import { Ban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useBlockActions } from "../../hooks/useBlocks";
import { useNow } from "../../hooks/useNow";
import { cn, formatMoment } from "../../lib/utils";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import { DisappearingMessages } from "./DisappearingMessages";
import { InfoPanel, PanelAction, PanelHero, PanelSection, PhotoViewer } from "./InfoPanel";
import { SharedMedia } from "./media/SharedMedia";
import { Button } from "../ui/Button";
import { alertContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";

/**
 * Details about the person in a private chat: their photo (click to see it full size),
 * whether they're online, their about text, and blocking.
 */
export function ContactInfoPanel({
  conversation,
  onClose,
  onOpenMedia,
}: {
  conversation: Conversation;
  onClose: () => void;
  onOpenMedia: (mediaId: number, messages: Message[]) => void;
}) {
  const { t } = useTranslation();
  const person = conversation.participant;
  const name = conversation.name ?? person?.name ?? t("chat.info.contact");
  const firstName = name.split(" ")[0];
  const now = useNow(30_000);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const { block, unblock } = useBlockActions();

  const presence = conversation.is_online
    ? t("chat.thread.online")
    : conversation.last_seen_at
      ? formatMoment(conversation.last_seen_at, now, "lastSeen")
      : null;

  return (
    <InfoPanel title={t("chat.info.title")} onClose={onClose}>
      <PanelHero name={name} src={person?.avatar} onViewPhoto={() => setPhotoOpen(true)}>
        {presence && <p className={cn("mt-1 text-[0.9375rem]", conversation.is_online ? "text-success" : "text-fg-muted")}>{presence}</p>}
      </PanelHero>

      <PanelSection title={t("chat.info.about")}>
        <p dir="auto" className="mt-1.5 text-[0.9375rem] leading-relaxed break-words">
          {person?.status_text || <span className="text-fg-subtle">{t("chat.info.nothing")}</span>}
        </p>
      </PanelSection>

      <SharedMedia conversationId={conversation.id} onOpenMedia={onOpenMedia} />

      <DisappearingMessages conversation={conversation} />

      {person && (
        <section className="py-2">
          {conversation.is_blocked ? (
            <PanelAction icon={Ban} danger onClick={() => unblock.mutate({ id: person.id, name: firstName })} disabled={unblock.isPending}>
              {t("chat.info.unblock", { name: firstName })}
            </PanelAction>
          ) : (
            <PanelAction icon={Ban} danger onClick={() => setConfirmBlock(true)}>
              {t("chat.info.block", { name: firstName })}
            </PanelAction>
          )}
        </section>
      )}

      {person?.avatar && (
        <PhotoViewer open={photoOpen} onOpenChange={setPhotoOpen} src={person.avatar} name={name} />
      )}

      {person && (
        <AlertDialog.Root open={confirmBlock} onOpenChange={setConfirmBlock}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay className={dialogOverlay} />
            <AlertDialog.Content className={`${alertContent} max-w-sm`}>
              <AlertDialog.Title className={dialogTitle}>{t("chat.info.blockTitle", { name: firstName })}</AlertDialog.Title>
              <AlertDialog.Description className={dialogDescription}>
                {t("chat.info.blockBody", { name: firstName })}
              </AlertDialog.Description>
              <div className="mt-6 flex justify-end gap-2">
                <AlertDialog.Cancel asChild>
                  <Button variant="secondary">{t("common.cancel")}</Button>
                </AlertDialog.Cancel>
                <Button
                  variant="danger"
                  loading={block.isPending}
                  onClick={() =>
                    block.mutate({ id: person.id, name: firstName }, { onSettled: () => setConfirmBlock(false) })
                  }
                >
                  {t("chat.info.blockConfirm")}
                </Button>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      )}
    </InfoPanel>
  );
}
