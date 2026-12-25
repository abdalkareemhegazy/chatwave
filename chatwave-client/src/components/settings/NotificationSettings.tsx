import { useState } from "react";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { canNotify, notify, notifyState } from "../../lib/notifications";
import { install, useInstallStore } from "../../lib/pwa";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { useUIStore } from "../../stores/uiStore";
import { Button } from "../ui/Button";
import { SettingsCard } from "./SettingsCard";
import { LockedNote, SwitchRow } from "../ui/SwitchRow";

/** Settings › Notifications and app: all of it is about this device. */
export function NotificationSettings() {
  const { t } = useTranslation();
  const allowed = useAuthStore(selectCan("notifications.desktop"));
  const { notifications, notificationSound, notificationPreview, setNotifications } = useUIStore();
  const { offer, installed } = useInstallStore();
  // Read again after the browser has asked.
  const [, setAsked] = useState(0);
  const state = notifyState(notifications);

  const turnOn = async (on: boolean) => {
    if (on && Notification.permission !== "granted" && (await Notification.requestPermission()) !== "granted") {
      setAsked((n) => n + 1);
      return;
    }
    setNotifications({ notifications: on });
    if (on) void notify({ title: "ChatWave", body: t("notifications.ready"), tag: "ready", path: "" }).catch(() => {});
  };

  return (
    <>
      <SettingsCard title={t("notifications.title")} description={t("notifications.description")}>
        {!allowed ? (
          <LockedNote className="mb-5">{t("notifications.notAllowed")}</LockedNote>
        ) : state === "blocked" || state === "unsupported" ? (
          <p className="mb-5 rounded-control bg-surface-2 px-4 py-3 text-sm leading-relaxed text-fg-muted">{t(state === "blocked" ? "notifications.blocked" : "notifications.unsupported")}</p>
        ) : null}
        <div className="space-y-5">
          <SwitchRow label={t("notifications.show")} hint={t("notifications.showHint")} checked={allowed && state === "on"} disabled={!allowed || !canNotify() || state === "blocked"} onChange={(on) => void turnOn(on)} />
          <SwitchRow label={t("notifications.preview")} hint={t("notifications.previewHint")} checked={notificationPreview} disabled={!allowed || state !== "on"} onChange={(on) => setNotifications({ notificationPreview: on })} />
          <SwitchRow label={t("notifications.sound")} hint={t("notifications.soundHint")} checked={allowed && notificationSound} disabled={!allowed} onChange={(on) => setNotifications({ notificationSound: on })} />
        </div>
      </SettingsCard>

      <SettingsCard title={t("notifications.installTitle")} description={t("notifications.installDescription")}>
        {installed ? (
          <p className="text-sm text-success">{t("notifications.installed")}</p>
        ) : offer ? (
          <Button onClick={() => void install()}>
            <Download className="size-4" aria-hidden="true" />
            {t("notifications.install")}
          </Button>
        ) : (
          <p className="text-sm leading-relaxed text-fg-muted">{t("notifications.installHow")}</p>
        )}
      </SettingsCard>
    </>
  );
}
