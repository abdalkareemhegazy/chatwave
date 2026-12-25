import { useState } from "react";
import { Dialog } from "radix-ui";
import dayjs from "dayjs";
import { ArrowLeft, CalendarClock, CircleAlert, Pencil, Plus, SendHorizontal, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ScheduledMessage } from "../../api/scheduled";
import { useScheduled, useScheduledActions } from "../../hooks/useScheduled";
import { cn, formatSchedule } from "../../lib/utils";
import { Button } from "../ui/Button";
import { dialogContent, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";

const MAX_LENGTH = 5000;
const INPUT = "YYYY-MM-DDTHH:mm";

/** What to show first: the waiting messages, or a new one with what was typed in the box. */
export type Scheduling = { view: "list" } | { view: "new"; body: string };

interface Props {
  conversationId: number;
  scheduling: Scheduling | null;
  onClose: () => void;
  /** What was typed is scheduled now, so it can leave the message box. */
  onScheduled: () => void;
}

export function ScheduleDialog({ scheduling, onClose, ...props }: Props) {
  return (
    <Dialog.Root open={scheduling !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[8vh] max-h-[84vh] max-w-md`}>
          {scheduling && <Content scheduling={scheduling} onClose={onClose} {...props} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Content({ conversationId, scheduling, onClose, onScheduled }: Props & { scheduling: Scheduling }) {
  const { t } = useTranslation();
  const fromBox = scheduling.view === "new";
  const [editing, setEditing] = useState<ScheduledMessage | "new" | null>(fromBox ? "new" : null);
  const { data: scheduled = [] } = useScheduled(conversationId);
  const { sendNow, remove } = useScheduledActions(conversationId);

  return (
    <>
      <div className="flex items-center gap-2 px-6 pt-6">
        {editing !== null && !fromBox && <IconButton icon={ArrowLeft} label={t("common.back")} size="sm" className="-ms-2 rtl:[&_svg]:rotate-180" onClick={() => setEditing(null)} />}
        <Dialog.Title className={dialogTitle}>{t(editing === "new" ? "scheduled.new" : editing ? "scheduled.edit" : "scheduled.title")}</Dialog.Title>
        <Dialog.Close asChild>
          <IconButton icon={X} label={t("common.close")} size="sm" className="ms-auto -me-2" />
        </Dialog.Close>
      </div>
      {editing !== null ? (
        <ScheduleForm
          conversationId={conversationId}
          scheduled={editing === "new" ? null : editing}
          draft={scheduling.view === "new" ? scheduling.body : ""}
          onDone={() => {
            if (!fromBox) return setEditing(null);
            onScheduled();
            onClose();
          }}
        />
      ) : (
        <>
          <ul className="scrollbar-thin mt-4 min-h-32 flex-1 space-y-2 overflow-y-auto border-t border-line/70 p-4">
            {scheduled.map((item) => (
              <li key={item.id} className="rounded-2xl bg-fg/4 p-3.5">
                <p className={cn("flex items-center gap-1.5 text-xs font-bold", item.has_failed ? "text-danger" : "text-primary")}>
                  {item.has_failed ? <CircleAlert className="size-3.5" aria-hidden="true" /> : <CalendarClock className="size-3.5" aria-hidden="true" />}
                  {item.has_failed ? t("scheduled.notSent") : formatSchedule(item.send_at)}
                </p>
                <p dir="auto" className="mt-1.5 line-clamp-4 text-[0.9375rem] break-words whitespace-pre-wrap">
                  {item.body}
                </p>
                <div className="-ms-2 mt-1.5 flex items-center">
                  <IconButton icon={SendHorizontal} size="sm" label={t("scheduled.sendNow")} className="rtl:[&_svg]:-scale-x-100" disabled={sendNow.isPending} onClick={() => sendNow.mutate(item.id)} />
                  <IconButton icon={Pencil} size="sm" label={t("scheduled.edit")} onClick={() => setEditing(item)} />
                  <IconButton icon={Trash2} size="sm" label={t("scheduled.cancel")} disabled={remove.isPending} onClick={() => remove.mutate(item.id)} />
                </div>
              </li>
            ))}
            {scheduled.length === 0 && <li className="px-4 py-10 text-center text-sm text-fg-muted">{t("scheduled.empty")}</li>}
          </ul>
          <div className="flex justify-end border-t border-line/70 p-4">
            <Button variant="secondary" onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden="true" />
              {t("scheduled.new")}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

function ScheduleForm({ conversationId, scheduled, draft, onDone }: { conversationId: number; scheduled: ScheduledMessage | null; draft: string; onDone: () => void }) {
  const { t } = useTranslation();
  const { save } = useScheduledActions(conversationId);
  const [body, setBody] = useState(scheduled?.body ?? draft);
  const [at, setAt] = useState(() => {
    const planned = dayjs(scheduled?.send_at);
    return (scheduled && planned.isAfter(dayjs()) ? planned : dayjs().add(1, "hour")).format(INPUT);
  });
  const [now] = useState(() => dayjs());
  const when = dayjs(at);
  const valid = when.isValid() && when.isAfter(now);

  // Quick choices, leaving out those already past.
  const choices = [
    { label: t("scheduled.inAnHour"), time: now.add(1, "hour") },
    { label: t("scheduled.tonight"), time: now.hour(20).minute(0) },
    { label: t("scheduled.tomorrow"), time: now.add(1, "day").hour(9).minute(0) },
    { label: t("scheduled.nextWeek"), time: now.add(7, "day").hour(9).minute(0) },
  ].filter(({ time }) => time.isAfter(now));

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ id: scheduled?.id ?? null, body: body.trim(), send_at: when.toISOString() }, { onSuccess: onDone });
      }}
    >
      <div className="scrollbar-thin space-y-4 overflow-y-auto px-6 py-5">
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={MAX_LENGTH}
          rows={4}
          dir="auto"
          autoFocus
          aria-label={t("chat.composer.label")}
          placeholder={t("chat.thread.writePlaceholder")}
          className="scrollbar-thin w-full resize-none rounded-2xl border border-line-strong bg-surface-2 px-4 py-3 text-[0.9375rem] leading-relaxed outline-none placeholder:text-fg-subtle focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        <div className="flex flex-wrap gap-2">
          {choices.map(({ label, time }) => {
            const value = time.format(INPUT);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={at === value}
                onClick={() => setAt(value)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  at === value ? "bg-primary-soft text-primary-soft-fg ring-1 ring-primary/45" : "bg-fg/5 text-fg-muted hover:bg-fg/9 hover:text-fg",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <label className="block text-sm font-semibold">
          {t("scheduled.when")}
          <input
            type="datetime-local"
            value={at}
            min={now.format(INPUT)}
            max={now.add(1, "year").subtract(1, "day").format(INPUT)}
            onChange={(event) => setAt(event.target.value)}
            className="mt-2 h-12 w-full rounded-2xl border border-line-strong bg-surface-2 px-4 text-base font-normal outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40 dark:[color-scheme:dark]"
          />
        </label>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line/70 p-4 ps-6">
        <p className="text-sm font-medium text-fg-muted" aria-live="polite">
          {valid ? formatSchedule(when.toISOString()) : t("scheduled.past")}
        </p>
        <Button type="submit" className="shrink-0" disabled={!body.trim() || !valid} loading={save.isPending}>
          {t("scheduled.save")}
        </Button>
      </div>
    </form>
  );
}
