import { useState } from "react";
import { Dialog } from "radix-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Users, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { createGroup } from "../../api/groups";
import { upsertConversation } from "../../hooks/useConversations";
import { getErrorMessage } from "../../lib/errors";
import type { Conversation } from "../../types/conversation";
import type { PublicUser } from "../../types/user";
import { Button } from "../ui/Button";
import { dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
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
      <div className="flex items-center gap-2 px-4 pt-5">
        <IconButton icon={ArrowLeft} label={t("common.back")} size="sm" className="rtl:[&_svg]:rotate-180" onClick={onBack} />
        <Dialog.Title className={dialogTitle}>{t("chat.groups.new")}</Dialog.Title>
        <Dialog.Close asChild>
          <IconButton icon={X} label={t("common.close")} size="sm" className="ms-auto" />
        </Dialog.Close>
      </div>
      <div className="px-6 pt-4">
        <TextField label={t("chat.groups.name")} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} icon={Users} autoComplete="off" />
      </div>
      <PeoplePicker chosen={people} onChange={setPeople} />
      <div className="flex items-center justify-between gap-3 border-t border-line/70 p-4">
        <p className="ps-2 text-[0.8125rem] text-fg-subtle">{t("chat.groups.photoLater")}</p>
        <Button type="submit" disabled={!name.trim() || people.length === 0} loading={create.isPending} className="shrink-0">
          {t("chat.groups.create")}
        </Button>
      </div>
    </form>
  );
}
