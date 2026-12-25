import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertDialog, Dialog, DropdownMenu } from "radix-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Camera, Copy, ImageOff, Link2, Link2Off, LogOut, MessageCircle, MoreHorizontal, Pencil, Quote, RefreshCw, ShieldCheck, ShieldOff, UserMinus, UserPlus, X } from "lucide-react";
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
import { alertContent, dialogContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";
import { menuContent, menuItem, menuItemDanger, menuSeparator } from "../ui/menuStyles";
import { Skeleton } from "../ui/Skeleton";
import { Switch } from "../ui/Switch";
import { TextField } from "../ui/TextField";
import { DisappearingCard } from "./DisappearingCard";
import { InfoPanel, PanelAction, PhotoViewer } from "./InfoPanel";
import { SharedMedia } from "./media/SharedMedia";
import { PeoplePicker } from "./PeoplePicker";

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
      <section className="relative flex flex-col items-center overflow-hidden rounded-3xl bg-surface px-6 pt-10 pb-6 text-center shadow-card">
        <div aria-hidden="true" className="bg-action absolute inset-x-0 top-0 h-32 opacity-90" />
        <div className="relative">
          <button
            type="button"
            disabled={!group.avatar}
            onClick={() => setPhotoOpen(true)}
            aria-label={t("chat.info.viewPhoto", { name: group.name })}
            className="rounded-full ring-4 ring-surface outline-none focus-visible:ring-ring"
          >
            <Avatar name={group.name} src={group.avatar} size="2xl" />
          </button>
          {group.can_edit && <PhotoButton hasPhoto={group.avatar !== null} saving={actions.photo.isPending} onSave={(photo) => actions.photo.mutateAsync(photo)} />}
        </div>
        <h3 dir="auto" className="relative mt-5 font-display text-2xl font-extrabold tracking-[-0.03em] text-fg">
          {group.name}
        </h3>
        <p className="mt-1 text-sm font-medium text-fg-muted">{t("chat.groups.people", { count: group.members_count })}</p>
        {group.can_edit && (
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden="true" />
            {t("chat.groups.edit")}
          </Button>
        )}
      </section>

      {group.description && (
        <section className="card p-5">
          <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-fg-subtle uppercase">
            <Quote className="size-3.5" aria-hidden="true" />
            {t("chat.groups.description")}
          </h4>
          <p dir="auto" className="mt-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-fg">
            {group.description}
          </p>
        </section>
      )}

      <section className="card p-1.5" aria-label={t("chat.groups.members")}>
        <h4 className="px-3.5 pt-3 pb-2 text-xs font-bold tracking-wider text-fg-subtle uppercase">{t("chat.groups.members")}</h4>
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
          <Skeleton className="m-3 h-10 rounded-2xl" />
        )}
      </section>

      {isAdmin && data && <InviteCard invite={data.invite} saving={actions.invite.isPending} onChange={(on) => actions.invite.mutate(on)} />}

      {isAdmin && (
        <section className="card space-y-4 p-5">
          {(["only_admins_send", "only_admins_edit"] as const).map((setting) => (
            <label key={setting} className="flex items-center justify-between gap-4 text-[0.9375rem] font-semibold">
              {t(setting === "only_admins_send" ? "chat.groups.onlyAdminsSend" : "chat.groups.onlyAdminsEdit")}
              <Switch checked={group[setting]} disabled={actions.settings.isPending} onCheckedChange={(on) => actions.settings.mutate({ [setting]: on })} />
            </label>
          ))}
        </section>
      )}

      <DisappearingCard conversation={conversation} />

      <SharedMedia conversationId={conversation.id} onOpenMedia={onOpenMedia} />

      <section className="card p-1.5">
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
            <div className="mt-7 flex justify-end gap-2">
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
    <li className="flex items-center gap-3 rounded-[1.125rem] px-3.5 py-2">
      <Avatar name={user.name} src={user.avatar} online={isMe ? null : user.is_online} size="md" />
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-start text-[0.9375rem] font-semibold">
          {isMe ? t("chat.bubble.you") : user.name}
        </p>
        <p dir="auto" className="truncate text-start text-xs text-fg-subtle">
          {user.status_text}
        </p>
      </div>
      {role === "admin" && <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary-soft-fg">{t("chat.groups.admin")}</span>}
      {!isMe && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <IconButton icon={MoreHorizontal} size="sm" label={t("chat.groups.memberMenu", { name: user.name })} className="-me-1.5" />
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

function InviteCard({ invite, saving, onChange }: { invite: string | null; saving: boolean; onChange: (on: boolean) => void }) {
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
    <section className="card p-1.5" aria-label={t("chat.groups.link")}>
      {link ? (
        <>
          <div className="px-3.5 pt-3 pb-2">
            <h4 className="text-xs font-bold tracking-wider text-fg-subtle uppercase">{t("chat.groups.link")}</h4>
            <p dir="ltr" className="mt-2 text-sm break-all text-fg-muted">
              {link}
            </p>
          </div>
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
          <span className="block text-xs font-medium text-fg-subtle">{t(allowed ? "chat.groups.makeLinkHint" : "chat.groups.linkNotAllowed")}</span>
        </PanelAction>
      )}
    </section>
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
        <IconButton icon={ImageOff} label={t("chat.groups.removePhoto")} disabled={saving} className="bg-surface shadow-pop ring-1 ring-line" onClick={() => void onSave(null)} />
      )}
      <IconButton icon={Camera} label={t("chat.groups.changePhoto")} disabled={saving} className="bg-surface shadow-pop ring-1 ring-line" onClick={() => input.current?.click()} />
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
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[14vh] max-w-md`}>
          <form onSubmit={submit} className="space-y-4 p-6">
            <Dialog.Title className={dialogTitle}>{t("chat.groups.edit")}</Dialog.Title>
            <TextField label={t("chat.groups.name")} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="off" />
            <label className="block space-y-1.5">
              <span className="text-[0.8125rem] font-semibold">{t("chat.groups.description")}</span>
              <textarea
                dir="auto"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="scrollbar-thin w-full resize-none rounded-2xl border border-line bg-surface-2/70 px-4 py-3 text-base text-fg outline-none focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/15"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <Button variant="secondary">{t("common.cancel")}</Button>
              </Dialog.Close>
              <Button type="submit" loading={saving} disabled={!name.trim()}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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
    <Dialog.Root open={open} onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} className={`${dialogContent} top-[10vh] max-h-[80vh] max-w-md`}>
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <Dialog.Title className={dialogTitle}>{t("chat.groups.add")}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" />
            </Dialog.Close>
          </div>
          <PeoplePicker chosen={people} onChange={setPeople} exclude={members.map((member) => member.user.id)} />
          <div className="flex items-center justify-between gap-3 border-t border-line/70 p-4">
            <p className="ps-2 text-[0.8125rem] text-fg-subtle">{t("chat.groups.addHint")}</p>
            <Button disabled={people.length === 0} loading={saving} onClick={() => onAdd(people)} className="shrink-0">
              {t("chat.groups.addConfirm")}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
