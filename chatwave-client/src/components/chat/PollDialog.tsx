import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePolls } from "../../hooks/usePolls";
import { Button } from "../ui/Button";
import { DialogHeader } from "../ui/DialogHeader";
import { Modal } from "../ui/Modal";
import { Switch } from "../ui/Switch";
import { TextField } from "../ui/TextField";

/** Same limits as the API. */
const MAX_OPTIONS = 10;

export function PollDialog({ conversationId, open, onClose }: { conversationId: number; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onOpenChange={(value) => !value && onClose()} className="top-[6vh] max-h-[88vh] max-w-md">
      <PollForm conversationId={conversationId} onClose={onClose} />
    </Modal>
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
      <DialogHeader title={t("polls.new")} />
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pt-1 pb-6">
        <TextField label={t("polls.question")} value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={255} autoComplete="off" />
        {options.map((option, index) => (
          <TextField
            key={index}
            label={t("polls.option", { number: index + 1 })}
            value={option}
            onChange={(event) => change(index, event.target.value)}
            maxLength={100}
            autoComplete="off"
          />
        ))}
        {repeated && (
          <p role="alert" className="text-sm text-danger">
            {t("polls.repeated")}
          </p>
        )}
        <div className="space-y-4 pt-2">
          {switches.map(({ id, label, checked, set }) => (
            <div key={id} className="flex items-center justify-between gap-4">
              <label htmlFor={id} className="text-[0.9375rem]">
                {label}
              </label>
              <Switch id={id} checked={checked} onCheckedChange={set} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-end border-t border-line px-6 py-4">
        <Button type="submit" disabled={!question.trim() || filled.length < 2 || repeated} loading={create.isPending}>
          {t("polls.send")}
        </Button>
      </div>
    </form>
  );
}
