import { useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { RadioGroup } from "radix-ui";
import { useTranslation } from "react-i18next";
import { Monitor, Smartphone } from "lucide-react";
import { usePerson, usePersonActions, useRoles } from "../../hooks/useAdmin";
import { useNow } from "../../hooks/useNow";
import { describeDevice } from "../../lib/device";
import { getStatus } from "../../lib/errors";
import { formatInternational } from "../../lib/phone";
import { opensDashboard, roleName } from "../../lib/roles";
import { cn, formatMoment, formatShortDate } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import type { AdminRole, AdminUser, PersonDetail } from "../../types/admin";
import { ActivityList } from "../../components/admin/ActivityList";
import { AdminCard, AdminPage, LoadFailed } from "../../components/admin/AdminPage";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { PersonRole, PersonStatus } from "../../components/admin/PersonFacts";
import { StatTile, StatTiles } from "../../components/admin/StatTile";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { CheckMark } from "../../components/ui/CheckMark";
import { DialogHeader } from "../../components/ui/DialogHeader";
import { choiceRow } from "../../components/ui/listStyles";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";

type Pending = "suspend" | "restore" | "role" | "signOut" | null;

/** One account: who they are, what they've done, and what an admin can do about it. */
export default function PersonPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const { data, isPending, error } = usePerson(id);

  return (
    <AdminPage title={t("admin.person.title")} back="/admin/people">
      {isPending ? (
        <div className="space-y-4" aria-label={t("admin.person.loading")}>
          <Skeleton className="h-60 rounded-card" />
          <Skeleton className="h-28 rounded-card" />
        </div>
      ) : !data ? (
        <LoadFailed message={getStatus(error) === 404 ? t("admin.person.gone") : t("admin.person.loadFailed")} />
      ) : (
        <Person detail={data} />
      )}
    </AdminPage>
  );
}

function Person({ detail }: { detail: PersonDetail }) {
  const { t } = useTranslation();
  const { user, stats, devices, activity } = detail;
  const me = useAuthStore((s) => s.user);
  const canModerate = useAuthStore(selectCan("admin.moderate"));
  const canChangeRoles = useAuthStore(selectCan("admin.roles"));
  const iAmAdmin = me?.role?.key === "admin";
  const isMe = me?.id === user.id;
  // Only admins can act on people who can open this dashboard (the API checks this too).
  const outranked = !iAmAdmin && user.has_admin_access;
  const isAdminRole = user.role.key === "admin";
  const canAct = !isMe && !outranked;
  const firstName = user.name.split(" ")[0];
  const actions = usePersonActions(user.id, firstName);
  const [pending, setPending] = useState<Pending>(null);
  const now = useNow(60_000);
  const close = () => setPending(null);

  const note = isMe
    ? t("admin.person.notes.me")
    : outranked
      ? t("admin.person.notes.outranked")
      : isAdminRole && canModerate && !user.suspended_at
        ? t("admin.person.notes.adminRole")
        : null;

  return (
    <>
      {user.suspended_at && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-danger/25 bg-danger-soft px-5 py-4">
          <p className="min-w-0 flex-1 basis-72 text-sm leading-relaxed text-danger">
            <span className="font-semibold">{t("admin.person.suspendedOn", { date: formatShortDate(user.suspended_at) })}</span>{" "}
            {user.suspension_reason ? t("admin.person.reason", { reason: user.suspension_reason }) : t("admin.person.noReason")}{" "}
            {t("admin.person.cantSignIn")}
          </p>
          {canModerate && !outranked && (
            <Button variant="secondary" size="sm" onClick={() => setPending("restore")}>
              {t("admin.person.restore")}
            </Button>
          )}
        </div>
      )}

      <section className="card">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 p-5 sm:p-6">
          <Avatar name={user.name} src={user.avatar} size="hero" online={user.is_online} />
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="text-xl leading-snug font-semibold">
              <bdi>{user.name}</bdi>
              {isMe && <span className="text-base font-normal text-fg-subtle"> {t("admin.person.you")}</span>}
            </h2>
            {user.status_text && (
              <p className="mt-0.5 text-[0.9375rem] text-fg-muted">
                <bdi>{user.status_text}</bdi>
              </p>
            )}
          </div>
          {canAct && (canChangeRoles || canModerate) && (
            <div className="flex flex-wrap gap-2">
              {canChangeRoles && (
                <Button variant="secondary" size="sm" onClick={() => setPending("role")}>
                  {t("admin.person.changeRole")}
                </Button>
              )}
              {canModerate && (
                <Button variant="secondary" size="sm" onClick={() => setPending("signOut")}>
                  {t("admin.person.signOutEverywhere")}
                </Button>
              )}
              {canModerate && !user.suspended_at && !isAdminRole && (
                <Button variant="secondary" size="sm" className="text-danger hover:bg-danger-soft" onClick={() => setPending("suspend")}>
                  {t("admin.person.suspend")}
                </Button>
              )}
            </div>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line p-5 sm:px-6 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
          <Detail label={user.email ? t("admin.person.email") : t("admin.person.phone")} className="col-span-2 lg:col-span-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <bdi dir="ltr" className="min-w-0 break-words">
                {user.email ?? (user.phone ? formatInternational(user.phone) : "—")}
              </bdi>
              {user.verified && <span className="text-sm text-success">{t("admin.person.verified")}</span>}
            </span>
          </Detail>
          <Detail label={t("admin.people.columns.role")}>
            <PersonRole role={user.role} adminAccess={user.has_admin_access} />
          </Detail>
          <Detail label={t("admin.people.columns.status")}>
            <PersonStatus user={user} />
          </Detail>
          <Detail label={t("admin.person.joined")}>{formatShortDate(user.created_at)}</Detail>
          <Detail label={t("admin.person.lastActive")}>
            {user.last_seen_at ? formatMoment(user.last_seen_at, now, "plain") : t("admin.person.neverSignedIn")}
          </Detail>
        </dl>
        {note && (canChangeRoles || canModerate) && (
          <p className="border-t border-line px-5 py-3.5 text-sm leading-relaxed text-fg-subtle sm:px-6">{note}</p>
        )}
      </section>

      <StatTiles>
        <StatTile label={t("admin.person.stats.messages")} value={stats.messages} />
        <StatTile label={t("admin.person.stats.conversations")} value={stats.conversations} />
        <StatTile label={t("admin.person.stats.blockedBy")} value={stats.blocked_by} unit={t("admin.units.people", { count: stats.blocked_by })} />
        <StatTile label={t("admin.person.stats.blocking")} value={stats.blocking} unit={t("admin.units.people", { count: stats.blocking })} />
      </StatTiles>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <AdminCard title={t("admin.person.devices.title")}>
          {devices.length === 0 ? (
            <p className="text-sm text-fg-subtle">{t("admin.person.devices.none")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {devices.map((device) => {
                const { label, mobile } = describeDevice(device.user_agent);
                const Icon = mobile ? Smartphone : Monitor;
                return (
                  <li key={device.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                    <Icon className="size-6 shrink-0 text-fg-muted" strokeWidth={1.5} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[0.9375rem]">{label}</p>
                      <p className="mt-0.5 text-[0.8125rem] text-fg-subtle">
                        {device.last_used_at ? formatMoment(device.last_used_at, now, "lastActive") : t("settings.devices.notUsed")}
                        {device.created_at && ` · ${t("settings.devices.signedIn", { date: formatShortDate(device.created_at) })}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminCard>
        <AdminCard title={t("admin.person.history.title")}>
          <ActivityList entries={activity} empty={t("admin.person.history.empty", { name: firstName })} />
        </AdminCard>
      </div>

      <ConfirmDialog
        open={pending === "suspend"}
        onOpenChange={(open) => !open && close()}
        title={t("admin.person.confirm.suspendTitle", { name: firstName })}
        description={t("admin.person.confirm.suspendBody", { name: firstName })}
        confirmLabel={t("admin.person.confirm.suspendConfirm", { name: firstName })}
        danger
        reasonLabel={t("admin.person.confirm.reason")}
        pending={actions.suspend.isPending}
        onConfirm={(reason) => actions.suspend.mutate(reason, { onSuccess: close })}
      />
      <ConfirmDialog
        open={pending === "restore"}
        onOpenChange={(open) => !open && close()}
        title={t("admin.person.confirm.restoreTitle", { name: firstName })}
        description={t("admin.person.confirm.restoreBody", { name: firstName })}
        confirmLabel={t("admin.person.restore")}
        pending={actions.restore.isPending}
        onConfirm={() => actions.restore.mutate(undefined, { onSuccess: close })}
      />
      <ConfirmDialog
        open={pending === "signOut"}
        onOpenChange={(open) => !open && close()}
        title={t("admin.person.confirm.signOutTitle", { name: firstName })}
        description={t("admin.person.confirm.signOutBody", { name: firstName })}
        confirmLabel={t("admin.person.signOutEverywhere")}
        pending={actions.signOut.isPending}
        onConfirm={() => actions.signOut.mutate(undefined, { onSuccess: close })}
      />
      <RoleDialog
        open={pending === "role"}
        onClose={close}
        user={user}
        firstName={firstName}
        saving={actions.setRole.isPending}
        onSave={(roleId) => actions.setRole.mutate(roleId, { onSuccess: close })}
      />
    </>
  );
}

/**
 * Pick a role for someone. Roles the viewer can't hand out (the Admin role unless they're
 * an admin, or one with permissions they don't have) are shown but can't be chosen.
 */
function RoleDialog({
  open,
  onClose,
  user,
  firstName,
  saving,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  user: AdminUser;
  firstName: string;
  saving: boolean;
  onSave: (roleId: number) => void;
}) {
  const { t } = useTranslation();
  const { data } = useRoles();
  const me = useAuthStore((s) => s.user);
  const [choice, setChoice] = useState<number | null>(null);
  const selected = choice ?? user.role.id;

  const canGive = (role: AdminRole) => {
    if (me?.role?.key === "admin") return !(role.key === "admin" && user.suspended_at);
    if (role.key === "admin" || user.role.key === "admin") return false;
    return role.permissions.every((permission) => me?.permissions?.includes(permission));
  };

  const close = () => {
    setChoice(null);
    onClose();
  };

  return (
    <Modal open={open} onOpenChange={(next) => !next && close()} className="top-[8vh] max-h-[84vh] max-w-lg">
      <DialogHeader title={t("admin.person.roleDialog.title", { name: firstName })} />
      <p className="px-6 pb-4 text-sm leading-relaxed text-fg-muted">{t("admin.person.roleDialog.description", { name: firstName })}</p>

      <RadioGroup.Root
        value={String(selected)}
        onValueChange={(value) => setChoice(Number(value))}
        aria-label={t("admin.people.roleLabel")}
        className="scrollbar-thin min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain border-t border-line px-6"
      >
        {data?.roles.map((role) => {
          const allowed = canGive(role) || role.id === user.role.id;
          const about = [
            role.id === user.role.id && t("admin.person.roleDialog.current"),
            opensDashboard(role.permissions) && t("admin.person.roleDialog.dashboard"),
            t("admin.roles.peopleCount", { count: role.users_count }),
            !allowed && t("admin.person.roleDialog.notAllowed"),
          ].filter(Boolean);
          return (
            <RadioGroup.Item key={role.id} value={String(role.id)} disabled={!allowed} className={choiceRow}>
              <span className="mt-0.5">
                <CheckMark checked={selected === role.id} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9375rem] font-medium">
                  <bdi>{roleName(role)}</bdi>
                </span>
                {(role.key || role.description) && (
                  <span className="mt-0.5 block text-sm leading-relaxed text-fg-muted">
                    <bdi>{role.key ? t(`admin.roleDescriptions.${role.key}`) : role.description}</bdi>
                  </span>
                )}
                <span className="mt-0.5 block text-[0.8125rem] text-fg-subtle">{about.join(" · ")}</span>
              </span>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>

      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <Button variant="secondary" onClick={close}>
          {t("common.cancel")}
        </Button>
        <Button loading={saving} disabled={selected === user.role.id} onClick={() => onSave(selected)}>
          {t("admin.person.roleDialog.save")}
        </Button>
      </div>
    </Modal>
  );
}

function Detail({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[0.8125rem] text-fg-subtle">{label}</dt>
      <dd className="mt-0.5 text-[0.9375rem]">{children}</dd>
    </div>
  );
}
