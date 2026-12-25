import { useState } from "react";
import { RadioGroup } from "radix-ui";
import toast from "react-hot-toast";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { removeDownloadedModels } from "../../lib/speech/engine";
import { SPEECH_MODELS } from "../../lib/speech/models";
import { formatNumber } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { useUIStore, type SpeechModel } from "../../stores/uiStore";
import { Button } from "../ui/Button";
import { CheckMark } from "../ui/CheckMark";
import { choiceRow } from "../ui/listStyles";
import { SettingsCard } from "./SettingsCard";
import { LockedNote, SwitchRow } from "../ui/SwitchRow";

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
          <div className="space-y-2">
            {!canSend && <LockedNote>{t("chat.voice.notAllowed")}</LockedNote>}
            {!canConvert && <LockedNote>{t("settings.voice.locked")}</LockedNote>}
          </div>
        </SettingsCard>
      )}

      <SettingsCard title={t("settings.voice.title")} description={t("settings.voice.description")}>
        <RadioGroup.Root
          value={model}
          onValueChange={(value) => setModel(value as SpeechModel)}
          disabled={!canConvert}
          aria-label={t("settings.voice.title")}
          className="divide-y divide-line border-y border-line"
        >
          {models.map((option) => (
            <RadioGroup.Item
              key={option}
              value={option}
              className={choiceRow}
            >
              <span className="mt-0.5">
                <CheckMark checked={model === option} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3 text-[0.9375rem] font-medium">
                  {t(`settings.voice.models.${option}.name`)}
                  <span className="shrink-0 text-[0.8125rem] font-normal text-fg-subtle">
                    {t("settings.voice.size", { megabytes: formatNumber(SPEECH_MODELS[option].megabytes) })}
                  </span>
                </span>
                <span className="mt-0.5 block text-sm leading-relaxed text-fg-muted">{t(`settings.voice.models.${option}.detail`)}</span>
              </span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>

        <div className="mt-5">
          <SwitchRow
            label={t("settings.voice.automatic")}
            hint={t("settings.voice.automaticHint")}
            checked={canConvert && automatic}
            disabled={!canConvert}
            onChange={setAutomatic}
          />
        </div>

        <p className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-fg-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          {t("settings.voice.private")}
        </p>
      </SettingsCard>

      <SettingsCard title={t("settings.voice.storageTitle")} description={t("settings.voice.storageDescription")}>
        <Button variant="secondary" size="sm" loading={removing} onClick={() => void remove()}>
          {t("settings.voice.remove")}
        </Button>
      </SettingsCard>
    </>
  );
}
