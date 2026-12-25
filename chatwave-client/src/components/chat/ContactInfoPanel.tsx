import { useState } from "react";
import { AlertDialog } from "radix-ui";
import { Ban, Quote } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useBlockActions } from "../../hooks/useBlocks";
import { useNow } from "../../hooks/useNow";
import { cn, formatMoment } from "../../lib/utils";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import { DisappearingCard } from "./DisappearingCard";
import { InfoPanel, PanelAction, PhotoViewer } from "./InfoPanel";
import { SharedMedia } from "./media/SharedMedia";
import { Avatar } from "../ui/Avatar";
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
        <section className="relative flex flex-col items-center overflow-hidden rounded-3xl bg-surface px-6 pt-10 pb-7 text-center shadow-card">
          {/* Their own patch of aurora behind the photo. */}
          <div aria-hidden="true" className="bg-action absolute inset-x-0 top-0 h-32 opacity-90" />
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(18rem_10rem_at_80%_0%,rgb(34_211_238/0.55),transparent_70%)]" />
          <div className="relative">
            {person?.avatar ? (
              <button
                type="button"
                onClick={() => setPhotoOpen(true)}
                className="rounded-full ring-4 ring-surface transition-transform duration-300 outline-none hover:scale-[1.03] focus-visible:ring-4 focus-visible:ring-ring"
              >
                <Avatar name={name} src={person.avatar} size="2xl" />
                <span className="sr-only">{t("chat.info.viewPhoto", { name })}</span>
              </button>
            ) : (
              <Avatar name={name} size="2xl" className="rounded-full ring-4 ring-surface" />
            )}
          </div>
          <h3 dir="auto" className="relative mt-5 font-display text-2xl font-extrabold tracking-[-0.03em] text-fg">
            {name}
          </h3>
          {presence && (
            <p
              className={cn(
                "relative mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.8125rem] font-semibold",
                conversation.is_online ? "bg-success-soft text-success" : "bg-fg/5 text-fg-muted",
              )}
            >
              {conversation.is_online && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
              {presence}
            </p>
          )}
        </section>

        <section className="card p-5">
          <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-fg-subtle uppercase">
            <Quote className="size-3.5" aria-hidden="true" />
            {t("chat.info.about")}
          </h4>
          <p dir="auto" className="mt-2.5 text-[0.9375rem] leading-relaxed text-fg">
            {person?.status_text || <span className="text-fg-subtle">{t("chat.info.nothing")}</span>}
          </p>
        </section>

        <DisappearingCard conversation={conversation} />

        <SharedMedia conversationId={conversation.id} onOpenMedia={onOpenMedia} />

        {person && (
          <section className="card p-1.5">
            {conversation.is_blocked ? (
              <PanelAction icon={Ban} danger
                onClick={() => unblock.mutate({ id: person.id, name: firstName })}
                disabled={unblock.isPending}
              >
                {t("chat.info.unblock", { name: firstName })}
              </PanelAction>
            ) : (
              <PanelAction icon={Ban} danger onClick={() => setConfirmBlock(true)}>{t("chat.info.block", { name: firstName })}</PanelAction>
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
              <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger">
                <Ban className="size-6" aria-hidden="true" />
              </span>
              <AlertDialog.Title className={dialogTitle}>{t("chat.info.blockTitle", { name: firstName })}</AlertDialog.Title>
              <AlertDialog.Description className={dialogDescription}>
                {t("chat.info.blockBody", { name: firstName })}
              </AlertDialog.Description>
              <div className="mt-7 flex justify-end gap-2">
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
