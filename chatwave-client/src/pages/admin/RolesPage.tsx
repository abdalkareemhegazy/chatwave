import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, LockKeyhole, Minus } from "lucide-react";
import { useRoleActions, useRoles } from "../../hooks/useAdmin";
import { getErrorMessage, getFieldErrors } from "../../lib/errors";
import { PERMISSION_GROUPS, permissionDescription, permissionLabel, roleName } from "../../lib/roles";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import type { AdminRole } from "../../types/admin";
import type { Permission } from "../../types/user";
import { AdminPage, LoadFailed } from "../../components/admin/AdminPage";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { formatCount } from "../../components/admin/charts/chartUtils";
import { Button } from "../../components/ui/Button";
import { DialogHeader } from "../../components/ui/DialogHeader";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { SwitchRow } from "../../components/ui/SwitchRow";
import { TextArea } from "../../components/ui/TextArea";
import { TextField } from "../../components/ui/TextField";
import { TextLink } from "../../components/ui/TextLink";

/**
 * Roles and what each one allows. Everyone has exactly one role; the Admin role always has
 * everything. Needs the "admin.roles" permission (the API enforces the same rules).
 */
export default function RolesPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useRoles();
  const actions = useRoleActions();
  const [editing, setEditing] = useState<AdminRole | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminRole | null>(null);

  return (
    <AdminPage
      title={t("admin.roles.title")}
      description={t("admin.roles.description")}
      actions={
        <Button size="sm" onClick={() => setEditing("new")}>
          {t("admin.roles.new")}
        </Button>
      }
    >
      {isPending ? (
        <div className="space-y-4" aria-label={t("admin.roles.loading")}>
          <Skeleton className="h-32 rounded-card" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      ) : isError || !data ? (
        <LoadFailed
          message={t("admin.roles.loadFailed")}
          onRetry={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : (
        data.roles.map((role) => <RoleCard key={role.id} role={role} onEdit={() => setEditing(role)} onDelete={() => setDeleting(role)} />)
      )}

      <RoleEditor
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        open={editing !== null}
        role={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("admin.roles.deleteDialog.title", { name: deleting ? roleName(deleting) : "" })}
        description={
          deleting?.users_count
            ? t("admin.roles.deleteDialog.people", { count: formatCount(deleting.users_count) })
            : t("admin.roles.deleteDialog.empty")
        }
        confirmLabel={t("admin.roles.deleteDialog.confirm")}
        danger
        pending={actions.remove.isPending}
        onConfirm={() => deleting && actions.remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </AdminPage>
  );
}

function RoleCard({ role, onEdit, onDelete }: { role: AdminRole; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation();
  const me = useAuthStore((s) => s.user);
  const mine = me?.role?.id === role.id;
  // Only admins can change the role they're in themselves (and nobody can change Admin).
  const editable = !role.locked && (!mine || me?.role?.key === "admin");
  const tags = [role.key && t("admin.roles.builtIn"), mine && t("admin.roles.yourRole")].filter(Boolean);

  return (
    <section className="card grid gap-x-10 gap-y-4 p-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-lg leading-snug font-semibold">
          <bdi>{roleName(role)}</bdi>
        </h2>
        <p className="mt-0.5 text-sm text-fg-subtle">
          <TextLink to={`/admin/people?role=${role.id}`}>{t("admin.roles.peopleCount", { count: role.users_count })}</TextLink>
          {tags.map((tag) => ` · ${tag}`)}
        </p>
        {(role.key || role.description) && (
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            <bdi>{role.key ? t(`admin.roleDescriptions.${role.key}`) : role.description}</bdi>
          </p>
        )}
        {!role.locked &&
          (editable ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={onEdit}>
                {t("admin.roles.edit")}
              </Button>
              {role.deletable && (
                <Button variant="ghost" size="sm" onClick={onDelete} className="text-danger hover:bg-danger-soft hover:text-danger">
                  {t("admin.roles.delete")}
                </Button>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-fg-subtle">{t("admin.roles.ownRoleNote")}</p>
          ))}
      </div>

      {role.locked ? (
        <p className="flex items-center gap-2.5 border-t border-line pt-4 text-[0.9375rem] text-fg-muted lg:border-t-0 lg:pt-0">
          <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
          {t("admin.roles.locked")}
        </p>
      ) : (
        <Allows permissions={role.permissions} />
      )}
    </section>
  );
}

/** What a role allows, area by area. Each one opens to show exactly what's on and off. */
function Allows({ permissions }: { permissions: Permission[] }) {
  const { t } = useTranslation();

  return (
    <ul className="-mb-2.5 divide-y divide-line border-t border-line lg:-mt-2.5 lg:border-t-0" aria-label={t("admin.roles.form.permissions")}>
      {PERMISSION_GROUPS.map((group) => {
        const granted = group.permissions.filter((permission) => permissions.includes(permission)).length;
        const total = group.permissions.length;
        return (
          <li key={group.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 py-2.5 text-[0.9375rem] outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{t(`admin.roles.groups.${group.id}`)}</span>
                <span className={cn("text-sm", granted > 0 ? "text-fg-muted" : "text-fg-subtle")}>
                  {granted === total
                    ? t("admin.roles.all")
                    : granted === 0
                      ? t("admin.roles.none")
                      : t("admin.roles.some", { granted: formatCount(granted), total: formatCount(total) })}
                </span>
                <ChevronDown className="size-4 shrink-0 text-fg-subtle transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="space-y-2 pt-0.5 pb-3.5 text-sm">
                {group.permissions.map((permission) => {
                  const on = permissions.includes(permission);
                  const Icon = on ? Check : Minus;
                  return (
                    <li key={permission} className={cn("flex items-center gap-2.5", on ? "text-fg-muted" : "text-fg-subtle")}>
                      <Icon className={cn("size-4 shrink-0", on && "text-primary")} aria-hidden="true" />
                      {permissionLabel(permission)}
                      <span className="sr-only">: {t(on ? "admin.system.on" : "admin.system.off")}</span>
                    </li>
                  );
                })}
              </ul>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

/** Create a role, or change one: its name, description and permissions, in groups. */
function RoleEditor({ open, role, onClose }: { open: boolean; role: AdminRole | null; onClose: () => void }) {
  const { t } = useTranslation();
  const me = useAuthStore((s) => s.user);
  const { create, update } = useRoleActions();
  const builtIn = Boolean(role?.key);
  const [name, setName] = useState(role ? roleName(role) : "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [granted, setGranted] = useState<Set<Permission>>(() => new Set(role?.permissions ?? []));
  const [nameError, setNameError] = useState<string | null>(null);
  const saving = create.isPending || update.isPending;

  // Nobody can hand out access they don't have themselves (admins have everything).
  const canGrant = (permission: Permission) => me?.role?.key === "admin" || (me?.permissions?.includes(permission) ?? false);

  const toggle = (permission: Permission, on: boolean) =>
    setGranted((current) => {
      const next = new Set(current);
      if (on) next.add(permission);
      else next.delete(permission);
      return next;
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!builtIn && trimmed.length === 0) return setNameError(t("admin.roles.form.nameRequired"));
    if (!builtIn && trimmed.length < 2) return setNameError(t("admin.roles.form.nameMin"));
    setNameError(null);

    // Built-in roles keep their stored name and description (the app translates them).
    const input = {
      name: builtIn && role ? role.name : trimmed,
      description: builtIn && role ? role.description : description.trim() || null,
      permissions: PERMISSION_GROUPS.flatMap((group) => group.permissions).filter((permission) => granted.has(permission)),
    };
    const onError = (error: unknown) => {
      const fields = getFieldErrors(error);
      if (fields.name) setNameError(fields.name);
      else toast.error(getErrorMessage(error, t("admin.roles.toasts.saveFailed")));
    };

    if (role) update.mutate({ id: role.id, input }, { onSuccess: onClose, onError });
    else create.mutate(input, { onSuccess: onClose, onError });
  };

  return (
    <Modal open={open} onOpenChange={(next) => !next && onClose()} className="top-[5vh] max-h-[90vh] max-w-xl">
      <DialogHeader title={role ? t("admin.roles.form.editTitle", { name: roleName(role) }) : t("admin.roles.form.createTitle")} />
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 pb-6">
          <p className="text-sm leading-relaxed text-fg-muted">{t("admin.roles.form.intro")}</p>
          <TextField
            label={t("admin.roles.form.name")}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setNameError(null);
            }}
            placeholder={t("admin.roles.form.namePlaceholder")}
            maxLength={50}
            disabled={builtIn}
            error={nameError ?? undefined}
            hint={builtIn ? t("admin.roles.form.nameBuiltIn") : undefined}
          />

          {!builtIn && (
            <TextArea
              label={t("admin.roles.form.description")}
              optional
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={255}
              rows={2}
              placeholder={t("admin.roles.form.descriptionPlaceholder")}
            />
          )}

          {PERMISSION_GROUPS.map((group) => (
            <fieldset key={group.id} className="border-t border-line pt-5">
              <legend className="contents text-base font-semibold">{t(`admin.roles.groups.${group.id}`)}</legend>
              <div className="mt-3 space-y-4">
                {group.permissions.map((permission) => (
                  <SwitchRow
                    key={permission}
                    label={permissionLabel(permission)}
                    hint={permissionDescription(permission)}
                    locked={!canGrant(permission) && t("admin.roles.form.cantGrant")}
                    checked={granted.has(permission)}
                    onChange={(on) => toggle(permission, on)}
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={saving}>
            {role ? t("admin.roles.form.save") : t("admin.roles.form.create")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
