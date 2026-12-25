import { useId, useState } from "react";
import { RadioGroup } from "radix-ui";
import toast from "react-hot-toast";
import { HardDriveDownload, LockKeyhole, ShieldCheck, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { removeDownloadedModels } from "../../lib/speech/engine";
import { SPEECH_MODELS } from "../../lib/speech/models";
import { cn, formatNumber } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { useUIStore, type SpeechModel } from "../../stores/uiStore";
import { Button } from "../ui/Button";
import { Switch } from "../ui/Switch";
import { ChoiceCheck } from "./ChoiceCheck";
import { SettingsCard } from "./SettingsCard";

const models: SpeechModel[] = ["fast", "balanced", "accurate"];

/**
 * Settings › Voice messages: how carefully voice messages are converted to text. The
 * conversion happens on this device, so the choice (and the downloaded model) is per device.
 */
export function VoiceSettings() {
  const { t } = useTranslation();
  const model = useUIStore((s) => s.speechModel);
  const setModel = useUIStore((s) => s.setSpeechModel);
  const automatic = useUIStore((s) => s.autoTranscribe);
  const setAutomatic = useUIStore((s) => s.setAutoTranscribe);
  const canConvert = useAuthStore(selectCan("voice.transcribe"));
  const canSend = useAuthStore(selectCan("voice.send"));
  const [removing, setRemoving] = useState(false);
  const id = useId();

  const remove = async () => {
    setRemoving(true);
    try {
      await removeDownloadedModels();
      toast.success(t("settings.voice.removed"));
    } catch {
      toast.error(t("errors.generic"));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      {(!canConvert || !canSend) && (
        <SettingsCard>
          <ul className="space-y-2">
            {!canSend && <Locked>{t("chat.voice.notAllowed")}</Locked>}
            {!canConvert && <Locked>{t("settings.voice.locked")}</Locked>}
          </ul>
        </SettingsCard>
      )}

      <SettingsCard title={t("settings.voice.title")} description={t("settings.voice.description")}>
        <RadioGroup.Root
          value={model}
          onValueChange={(value) => setModel(value as SpeechModel)}
          disabled={!canConvert}
          aria-label={t("settings.voice.title")}
          className="space-y-2.5"
        >
          {models.map((option) => (
            <RadioGroup.Item
              key={option}
              value={option}
              className={cn(
                "group flex w-full items-center gap-4 rounded-[1.25rem] bg-fg/3 p-4 text-start ring-1 ring-line transition outline-none",
                "hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-ring",
                "data-[state=checked]:bg-primary-soft data-[state=checked]:ring-2 data-[state=checked]:ring-primary",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-[0.9375rem] font-bold text-fg">
                  {t(`settings.voice.models.${option}.name`)}
                  <span className="inline-flex items-center gap-1 rounded-full bg-fg/8 px-2 py-0.5 text-[0.6875rem] font-semibold text-fg-muted">
                    <HardDriveDownload className="size-3" aria-hidden="true" />
                    {t("settings.voice.size", { megabytes: formatNumber(SPEECH_MODELS[option].megabytes) })}
                  </span>
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-fg-muted">{t(`settings.voice.models.${option}.detail`)}</span>
              </span>
              <ChoiceCheck />
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>

        <div className="mt-6 flex items-start justify-between gap-6 border-t border-line/80 pt-6">
          <div>
            <label htmlFor={id} className="text-[0.9375rem] font-semibold text-fg">
              {t("settings.voice.automatic")}
            </label>
            <p id={`${id}-hint`} className="mt-1 text-sm leading-relaxed text-fg-muted">
              {t("settings.voice.automaticHint")}
            </p>
          </div>
          <Switch id={id} checked={canConvert && automatic} disabled={!canConvert} onCheckedChange={setAutomatic} aria-describedby={`${id}-hint`} />
        </div>

        <p className="mt-6 flex items-start gap-2.5 rounded-2xl bg-success-soft px-4 py-3 text-sm text-success">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t("settings.voice.private")}
        </p>
      </SettingsCard>

      <SettingsCard title={t("settings.voice.storageTitle")} description={t("settings.voice.storageDescription")}>
        <Button variant="secondary" size="sm" loading={removing} onClick={() => void remove()}>
          <Trash2 className="size-3.5" aria-hidden="true" />
          {t("settings.voice.remove")}
        </Button>
      </SettingsCard>
    </>
  );
}

function Locked({ children }: { children: string }) {
  return (
    <li className="flex items-center gap-2.5 text-sm font-medium text-warning">
      <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </li>
  );
}
