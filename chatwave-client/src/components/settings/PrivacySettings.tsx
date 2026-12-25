import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { updateProfile } from "../../api/profile";
import { useBlockActions, useBlockedPeople } from "../../hooks/useBlocks";
import { useUpdateCurrentUser } from "../../hooks/useSession";
import { getErrorMessage } from "../../lib/errors";
import { selectCan, useAuthStore } from "../../stores/authStore";
import type { User } from "../../types/user";
import { PersonName } from "../chat/PersonRow";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { SettingsCard } from "./SettingsCard";
import { LockedNote, SwitchRow } from "../ui/SwitchRow";

/** Settings › Privacy: read receipts, who sees when you're online, and the people you've blocked. */
export function PrivacySettings() {
  const { t } = useTranslation();
  const canHideReceipts = useAuthStore(selectCan("receipts.hide"));
  const canHidePresence = useAuthStore(selectCan("presence.hide"));
  const seesStatus = useAuthStore(selectCan("messages.status"));

  return (
    <>
      <SettingsCard>
        <div className="space-y-5">
          <div>
            <PrivacySwitch
              setting="read_receipts"
              allowed={canHideReceipts}
              label={t("settings.privacy.receipts.label")}
              hint={t("settings.privacy.receipts.hint")}
              locked={t("settings.privacy.receipts.locked")}
              savedOn={t("settings.privacy.receipts.on")}
              savedOff={t("settings.privacy.receipts.off")}
            />
            {!seesStatus && <LockedNote className="mt-2">{t("settings.privacy.receipts.noStatus")}</LockedNote>}
          </div>
          <PrivacySwitch
            setting="show_online_status"
            allowed={canHidePresence}
            label={t("settings.privacy.online.label")}
            hint={t("settings.privacy.online.hint")}
            locked={t("settings.privacy.online.locked")}
            savedOn={t("settings.privacy.online.shown")}
            savedOff={t("settings.privacy.online.hidden")}
          />
        </div>
      </SettingsCard>

      <BlockedPeopleCard />
    </>
  );
}

type PrivacySetting = "read_receipts" | "show_online_status";

/**
 * An on/off privacy setting. Turning it off needs a role that allows it; without that it
 * stays on (the server also treats it as on), and the switch says why it's locked.
 */
function PrivacySwitch({
  setting,
  allowed,
  label,
  hint,
  locked,
  savedOn,
  savedOff,
}: {
  setting: PrivacySetting;
  allowed: boolean;
  label: string;
  hint: string;
  locked: string;
  savedOn: string;
  savedOff: string;
}) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const updateUser = useUpdateCurrentUser();
  const checked = !allowed || (user?.[setting] ?? true);

  const mutation = useMutation({
    mutationFn: (on: boolean) => updateProfile({ [setting]: on }),
    // Flip the switch immediately; put it back if saving fails.
    onMutate: (on) => {
      const previous = useAuthStore.getState().user;
      if (previous) updateUser({ ...previous, [setting]: on } as User);
      return { previous };
    },
    onSuccess: (updated) => {
      updateUser(updated);
      toast.success(updated[setting] ? savedOn : savedOff);
    },
    onError: (error, _on, context) => {
      if (context?.previous) updateUser(context.previous);
      toast.error(getErrorMessage(error, t("settings.privacy.saveFailed")));
    },
  });

  return <SwitchRow label={label} hint={hint} locked={!allowed && locked} checked={checked} onChange={(on) => mutation.mutate(on)} />;
}

function BlockedPeopleCard() {
  const { t } = useTranslation();
  const { data: people, isPending, isError } = useBlockedPeople();
  const { unblock } = useBlockActions();

  return (
    <SettingsCard title={t("settings.privacy.blocked.title")} description={t("settings.privacy.blocked.description")}>
      {isPending ? (
        <div className="space-y-4" aria-label={t("settings.privacy.blocked.loading")}>
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          ))}
        </div>
      ) : isError || !people ? (
        <p className="text-sm text-fg-muted">{t("settings.privacy.blocked.loadFailed")}</p>
      ) : people.length === 0 ? (
        <p className="text-sm text-fg-subtle">{t("settings.privacy.blocked.empty")}</p>
      ) : (
        <ul className="divide-y divide-line">
          {people.map((person) => {
            const firstName = person.name.split(" ")[0];
            return (
              <li key={person.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={person.name} src={person.avatar} />
                <PersonName person={person} />
                <Button
                  variant="secondary"
                  size="sm"
                  loading={unblock.isPending && unblock.variables?.id === person.id}
                  onClick={() => unblock.mutate({ id: person.id, name: firstName })}
                >
                  {t("settings.privacy.blocked.unblock")}
                  <span className="sr-only"> {person.name}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </SettingsCard>
  );
}
