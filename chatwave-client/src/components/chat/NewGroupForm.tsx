import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { createGroup } from "../../api/groups";
import { upsertConversation } from "../../hooks/useConversations";
import { getErrorMessage } from "../../lib/errors";
import type { Conversation } from "../../types/conversation";
import type { PublicUser } from "../../types/user";
import { Button } from "../ui/Button";
import { DialogHeader } from "../ui/DialogHeader";
import { TextField } from "../ui/TextField";
import { PeoplePicker } from "./PeoplePicker";

/** Name the group and choose who's in it. Goes inside a dialog. */
export function NewGroupForm({ onBack, onCreated }: { onBack: () => void; onCreated: (conversation: Conversation) => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [people, setPeople] = useState<PublicUser[]>([]);
  const create = useMutation({
    mutationFn: createGroup,
    onSuccess: (conversation) => {
      upsertConversation(queryClient, conversation);
      onCreated(conversation);
    },
    onError: (error) => toast.error(getErrorMessage(error, t("chat.groups.createFailed"))),
  });

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate({ name: name.trim(), description: "", user_ids: people.map((person) => person.id) });
      }}
    >
      <DialogHeader title={t("chat.groups.new")} onBack={onBack} />
      <div className="px-5 pt-1 pb-4">
        <TextField label={t("chat.groups.name")} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="off" autoFocus />
      </div>
      <PeoplePicker chosen={people} onChange={setPeople} />
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
        <p className="text-[0.8125rem] text-fg-subtle">{t("chat.groups.photoLater")}</p>
        <Button type="submit" disabled={!name.trim() || people.length === 0} loading={create.isPending} className="shrink-0">
          {t("chat.groups.create")}
        </Button>
      </div>
    </form>
  );
}
