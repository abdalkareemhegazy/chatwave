import { useState } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePolls } from "../../hooks/usePolls";
import { Button } from "../ui/Button";
import { dialogContent, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { Switch } from "../ui/Switch";
import { TextField } from "../ui/TextField";

/** Same limits as the API. */
const MAX_OPTIONS = 10;

export function PollDialog({ conversationId, open, onClose }: { conversationId: number; open: boolean; onClose: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => !value && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[6vh] max-h-[88vh] max-w-md`}>
          <PollForm conversationId={conversationId} onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PollForm({ conversationId, onClose }: { conversationId: number; onClose: () => void }) {
  const { t } = useTranslation();
  const { create } = usePolls(conversationId);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [anonymous, setAnonymous] = useState(false);

  const filled = options.map((option) => option.trim()).filter(Boolean);
  const repeated = new Set(filled.map((option) => option.toLowerCase())).size < filled.length;

  // There's always an empty one to type the next answer in.
  const change = (index: number, value: string) => {
    const next = options.map((option, i) => (i === index ? value : option));
    if (next.every((option) => option.trim()) && next.length < MAX_OPTIONS) next.push("");
    setOptions(next);
  };

  const switches = [
    { id: "poll-multiple", label: t("polls.allowSeveral"), checked: multiple, set: setMultiple },
    { id: "poll-anonymous", label: t("polls.hideWho"), checked: anonymous, set: setAnonymous },
  ];

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate({ question: question.trim(), options: filled, multiple, anonymous }, { onSuccess: onClose });
      }}
    >
      <div className="flex items-start justify-between gap-4 px-6 pt-6">
        <Dialog.Title className={dialogTitle}>{t("polls.new")}</Dialog.Title>
        <Dialog.Close asChild>
          <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" />
        </Dialog.Close>
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
        <TextField label={t("polls.question")} value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={255} autoComplete="off" dir="auto" autoFocus />
        {options.map((option, index) => (
          <TextField
            key={index}
            label={t("polls.option", { number: index + 1 })}
            value={option}
            onChange={(event) => change(index, event.target.value)}
            maxLength={100}
            autoComplete="off"
            dir="auto"
          />
        ))}
        {repeated && (
          <p role="alert" className="text-sm font-medium text-danger">
            {t("polls.repeated")}
          </p>
        )}
        <div className="space-y-3 pt-2">
          {switches.map(({ id, label, checked, set }) => (
            <div key={id} className="flex items-center justify-between gap-4">
              <label htmlFor={id} className="text-sm font-medium">
                {label}
              </label>
              <Switch id={id} checked={checked} onCheckedChange={set} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-end border-t border-line/70 p-4">
        <Button type="submit" disabled={!question.trim() || filled.length < 2 || repeated} loading={create.isPending}>
          {t("polls.send")}
        </Button>
      </div>
    </form>
  );
}
