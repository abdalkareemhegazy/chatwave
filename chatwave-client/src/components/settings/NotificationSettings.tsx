import { useId, useState } from "react";
import { BellOff, CircleCheck, Download, LockKeyhole } from "lucide-react";
import { useTranslation } from "react-i18next";
import { canNotify, notify, notifyState } from "../../lib/notifications";
import { install, useInstallStore } from "../../lib/pwa";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { useUIStore } from "../../stores/uiStore";
import { Button } from "../ui/Button";
import { Switch } from "../ui/Switch";
import { SettingsCard } from "./SettingsCard";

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
          <Note icon={LockKeyhole}>{t("notifications.notAllowed")}</Note>
        ) : state === "blocked" || state === "unsupported" ? (
          <Note icon={BellOff}>{t(state === "blocked" ? "notifications.blocked" : "notifications.unsupported")}</Note>
        ) : null}
        <div className="space-y-6">
          <Row label={t("notifications.show")} hint={t("notifications.showHint")} checked={allowed && state === "on"} disabled={!allowed || !canNotify() || state === "blocked"} onChange={(on) => void turnOn(on)} />
          <Row label={t("notifications.preview")} hint={t("notifications.previewHint")} checked={notificationPreview} disabled={!allowed || state !== "on"} onChange={(on) => setNotifications({ notificationPreview: on })} />
          <Row label={t("notifications.sound")} hint={t("notifications.soundHint")} checked={allowed && notificationSound} disabled={!allowed} onChange={(on) => setNotifications({ notificationSound: on })} />
        </div>
      </SettingsCard>

      <SettingsCard title={t("notifications.installTitle")} description={t("notifications.installDescription")}>
        {installed ? (
          <p className="flex items-center gap-2.5 text-sm font-semibold text-success">
            <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
            {t("notifications.installed")}
          </p>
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

function Note({ icon: Icon, children }: { icon: typeof BellOff; children: string }) {
  return (
    <p className="mb-6 flex items-start gap-2.5 rounded-2xl bg-fg/5 px-4 py-3 text-sm font-medium text-fg-muted">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

function Row({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <label htmlFor={id} className="text-[0.9375rem] font-semibold text-fg">
          {label}
        </label>
        <p id={`${id}-hint`} className="mt-1 text-sm leading-relaxed text-fg-muted">
          {hint}
        </p>
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
    </div>
  );
}
