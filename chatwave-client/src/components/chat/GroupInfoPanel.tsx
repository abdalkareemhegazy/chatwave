import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertDialog, DropdownMenu } from "radix-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Camera, Copy, ImageOff, Link2, Link2Off, LogOut, MessageCircle, MoreHorizontal, Pencil, RefreshCw, ShieldCheck, ShieldOff, UserMinus, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { createConversation } from "../../api/conversations";
import { upsertConversation } from "../../hooks/useConversations";
import { useGroupActions, useMembers } from "../../hooks/useGroup";
import { getErrorMessage } from "../../lib/errors";
import { cn } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import type { Conversation, Group, GroupMember } from "../../types/conversation";
import type { Message } from "../../types/message";
import type { PublicUser } from "../../types/user";
import { PhotoEditorDialog, type PickedPhoto } from "../settings/PhotoEditorDialog";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { DialogHeader } from "../ui/DialogHeader";
import { alertContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { menuContent, menuItem, menuItemDanger, menuSeparator } from "../ui/menuStyles";
import { Modal } from "../ui/Modal";
import { Skeleton } from "../ui/Skeleton";
import { Switch } from "../ui/Switch";
import { TextArea } from "../ui/TextArea";
import { TextField } from "../ui/TextField";
import { DisappearingMessages } from "./DisappearingMessages";
import { InfoPanel, PanelAction, PanelHero, PanelSection, PhotoViewer } from "./InfoPanel";
import { SharedMedia } from "./media/SharedMedia";
import { PeoplePicker } from "./PeoplePicker";
import { PersonName } from "./PersonRow";

/** A group's photo, name, description, people, invite link and settings. */
export function GroupInfoPanel({
  conversation,
  group,
  onClose,
  onOpenMedia,
}: {
  conversation: Conversation;
  group: Group;
  onClose: () => void;
  onOpenMedia: (mediaId: number, messages: Message[]) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data } = useMembers(conversation.id);
  const actions = useGroupActions(conversation.id);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const isAdmin = group.my_role === "admin";

  return (
    <InfoPanel title={t("chat.groups.info")} onClose={onClose}>
      <PanelHero
        name={group.name}
        src={group.avatar}
        onViewPhoto={() => setPhotoOpen(true)}
        photoButton={group.can_edit && <PhotoButton hasPhoto={group.avatar !== null} saving={actions.photo.isPending} onSave={(photo) => actions.photo.mutateAsync(photo)} />}
      >
        <p className="mt-1 text-[0.9375rem] text-fg-muted">{t("chat.groups.people", { count: group.members_count })}</p>
        {group.can_edit && (
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden="true" />
            {t("chat.groups.edit")}
          </Button>
        )}
      </PanelHero>

      {group.description && (
        <PanelSection title={t("chat.groups.description")}>
          <p dir="auto" className="mt-1.5 text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap">
            {group.description}
          </p>
        </PanelSection>
      )}

      <SharedMedia conversationId={conversation.id} onOpenMedia={onOpenMedia} />

      <PanelSection title={t("chat.groups.members")} className="px-0 pb-2 [&>h4]:px-6 [&>h4]:pb-1.5">
        {group.can_edit && (
          <PanelAction icon={UserPlus} onClick={() => setAdding(true)}>
            {t("chat.groups.add")}
          </PanelAction>
        )}
        {data ? (
          <ul>
            {data.members.map((member) => (
              <MemberRow key={member.user.id} member={member} isAdmin={isAdmin} actions={actions} />
            ))}
          </ul>
        ) : (
          <Skeleton className="mx-6 my-2 h-10 rounded-control" />
        )}
      </PanelSection>

      {isAdmin && data && <InviteLink invite={data.invite} saving={actions.invite.isPending} onChange={(on) => actions.invite.mutate(on)} />}

      {isAdmin && (
        <section className="space-y-4 px-6 py-5">
          {(["only_admins_send", "only_admins_edit"] as const).map((setting) => (
            <label key={setting} className="flex items-center justify-between gap-4 text-[0.9375rem] leading-snug">
              {t(setting === "only_admins_send" ? "chat.groups.onlyAdminsSend" : "chat.groups.onlyAdminsEdit")}
              <Switch checked={group[setting]} disabled={actions.settings.isPending} onCheckedChange={(on) => actions.settings.mutate({ [setting]: on })} />
            </label>
          ))}
        </section>
      )}

      <DisappearingMessages conversation={conversation} />

      <section className="py-2">
        <PanelAction icon={LogOut} danger onClick={() => setLeaving(true)}>
          {t("chat.groups.leave")}
        </PanelAction>
      </section>

      {group.avatar && <PhotoViewer open={photoOpen} onOpenChange={setPhotoOpen} src={group.avatar} name={group.name} />}

      <EditDialog key={editing ? "open" : "closed"} open={editing} group={group} saving={actions.update.isPending} onClose={() => setEditing(false)} onSave={(values) => actions.update.mutate(values, { onSuccess: () => setEditing(false) })} />
      <AddPeopleDialog
        open={adding}
        members={data?.members ?? []}
        saving={actions.add.isPending}
        onClose={() => setAdding(false)}
        onAdd={(people) => actions.add.mutate(people.map((person) => person.id), { onSuccess: () => setAdding(false) })}
      />

      <AlertDialog.Root open={leaving} onOpenChange={setLeaving}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className={dialogOverlay} />
          <AlertDialog.Content className={`${alertContent} max-w-sm`}>
            <AlertDialog.Title className={dialogTitle}>{t("chat.groups.leaveTitle", { name: group.name })}</AlertDialog.Title>
            <AlertDialog.Description className={dialogDescription}>{t(group.members_count === 1 ? "chat.groups.leaveLast" : "chat.groups.leaveBody")}</AlertDialog.Description>
            <div className="mt-6 flex justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <Button variant="secondary">{t("common.cancel")}</Button>
              </AlertDialog.Cancel>
              <Button variant="danger" loading={actions.leave.isPending} onClick={() => actions.leave.mutate(undefined, { onSuccess: () => navigate("/chat") })}>
                {t("chat.groups.leaveConfirm")}
              </Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </InfoPanel>
  );
}

function MemberRow({ member: { user, role }, isAdmin, actions }: { member: GroupMember; isAdmin: boolean; actions: ReturnType<typeof useGroupActions> }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meId = useAuthStore((s) => s.user?.id);
  const isMe = user.id === meId;
  const message = useMutation({
    mutationFn: () => createConversation(user.id),
    onSuccess: (conversation) => {
      upsertConversation(queryClient, conversation);
      navigate(`/chat/${conversation.id}`);
    },
    onError: (error) => toast.error(getErrorMessage(error, t("chat.newChat.startFailed"))),
  });

  return (
    <li className="flex items-center gap-3 px-6 py-2">
      <Avatar name={user.name} src={user.avatar} online={isMe ? null : user.is_online} size="md" />
      <PersonName person={user} name={isMe ? t("chat.bubble.you") : user.name} />
      {role === "admin" && <span className="shrink-0 rounded-md bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary-soft-fg">{t("chat.groups.admin")}</span>}
      {!isMe && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <IconButton icon={MoreHorizontal} size="sm" label={t("chat.groups.memberMenu", { name: user.name })} className="-me-2" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={12} className={menuContent}>
              <DropdownMenu.Item className={menuItem} onSelect={() => message.mutate()}>
                <MessageCircle aria-hidden="true" />
                {t("chat.groups.message")}
              </DropdownMenu.Item>
              {isAdmin && (
                <>
                  <DropdownMenu.Item className={menuItem} onSelect={() => actions.role.mutate({ userId: user.id, role: role === "admin" ? "member" : "admin" })}>
                    {role === "admin" ? <ShieldOff aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
                    {t(role === "admin" ? "chat.groups.removeAdmin" : "chat.groups.makeAdmin")}
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator className={menuSeparator} />
                  <DropdownMenu.Item className={cn(menuItem, menuItemDanger)} onSelect={() => actions.remove.mutate(user.id)}>
                    <UserMinus aria-hidden="true" />
                    {t("chat.groups.remove")}
                  </DropdownMenu.Item>
                </>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </li>
  );
}

function InviteLink({ invite, saving, onChange }: { invite: string | null; saving: boolean; onChange: (on: boolean) => void }) {
  const { t } = useTranslation();
  const allowed = useAuthStore(selectCan("groups.invite"));
  const link = invite && `${window.location.origin}/join/${invite}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link ?? "");
      toast.success(t("chat.groups.linkCopied"));
    } catch {
      toast.error(t("chat.bubble.copyFailed"));
    }
  };

  return (
    <PanelSection title={t("chat.groups.link")} className="px-0 pb-2 [&>h4]:px-6 [&>h4]:pb-1.5">
      {link ? (
        <>
          <p dir="ltr" className="px-6 pb-2 text-sm break-all text-fg-muted">
            {link}
          </p>
          <PanelAction icon={Copy} onClick={() => void copy()}>
            {t("chat.groups.copyLink")}
          </PanelAction>
          {allowed && (
            <PanelAction icon={RefreshCw} disabled={saving} onClick={() => onChange(true)}>
              {t("chat.groups.resetLink")}
            </PanelAction>
          )}
          <PanelAction icon={Link2Off} danger disabled={saving} onClick={() => onChange(false)}>
            {t("chat.groups.stopLink")}
          </PanelAction>
        </>
      ) : (
        <PanelAction icon={Link2} disabled={saving || !allowed} onClick={() => onChange(true)}>
          <span className="block">{t("chat.groups.makeLink")}</span>
          <span className="mt-0.5 block text-[0.8125rem] text-fg-subtle">{t(allowed ? "chat.groups.makeLinkHint" : "chat.groups.linkNotAllowed")}</span>
        </PanelAction>
      )}
    </PanelSection>
  );
}

/** The camera on the photo: a new one goes through the same editor as profile photos. */
function PhotoButton({ hasPhoto, saving, onSave }: { hasPhoto: boolean; saving: boolean; onSave: (photo: File | null) => Promise<unknown> }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);

  return (
    <div className="absolute end-1 bottom-1 flex gap-1.5">
      {hasPhoto && (
        <IconButton icon={ImageOff} label={t("chat.groups.removePhoto")} disabled={saving} className="border border-line bg-surface hover:bg-surface-2" onClick={() => void onSave(null)} />
      )}
      <IconButton icon={Camera} label={t("chat.groups.changePhoto")} disabled={saving} className="bg-primary text-primary-fg ring-2 ring-surface hover:bg-primary-hover hover:text-primary-fg" onClick={() => input.current?.click()} />
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        data-testid="group-photo"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) setPicked({ file, url: URL.createObjectURL(file) });
          event.target.value = "";
        }}
      />
      <PhotoEditorDialog
        photo={picked}
        saving={saving}
        onCancel={() => setPicked(null)}
        onSave={(photo) => void onSave(photo).then(() => setPicked(null), () => {})}
        onError={() => toast.error(t("chat.actions.failed"))}
      />
    </div>
  );
}

function EditDialog({ open, group, saving, onClose, onSave }: { open: boolean; group: Group; saving: boolean; onClose: () => void; onSave: (values: { name: string; description: string }) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({ name: name.trim(), description: description.trim() });
  };

  return (
    <Modal open={open} onOpenChange={(next) => !next && onClose()} className="top-[14vh] max-w-md">
      <DialogHeader title={t("chat.groups.edit")} />
      <form onSubmit={submit} className="space-y-4 px-6 pt-1 pb-6">
        <TextField label={t("chat.groups.name")} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="off" />
        <TextArea label={t("chat.groups.description")} rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={saving} disabled={!name.trim()}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function AddPeopleDialog({ open, members, saving, onClose, onAdd }: { open: boolean; members: GroupMember[]; saving: boolean; onClose: () => void; onAdd: (people: PublicUser[]) => void }) {
  const { t } = useTranslation();
  const [people, setPeople] = useState<PublicUser[]>([]);
  const close = () => {
    setPeople([]);
    onClose();
  };
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setPeople([]);
  }

  return (
    <Modal open={open} onOpenChange={(next) => !next && close()} className="top-[10vh] max-h-[80vh] max-w-md">
      <DialogHeader title={t("chat.groups.add")} />
      <PeoplePicker chosen={people} onChange={setPeople} exclude={members.map((member) => member.user.id)} />
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
        <p className="text-[0.8125rem] text-fg-subtle">{t("chat.groups.addHint")}</p>
        <Button disabled={people.length === 0} loading={saving} onClick={() => onAdd(people)} className="shrink-0">
          {t("chat.groups.addConfirm")}
        </Button>
      </div>
    </Modal>
  );
}
