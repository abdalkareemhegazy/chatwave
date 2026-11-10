import { RadioGroup } from "radix-ui";
import { useTranslation } from "react-i18next";
import { useLanguage } from "../../hooks/useLanguage";
import { LANGUAGES, type Language } from "../../i18n/languages";
import { ChoiceCheck } from "./ChoiceCheck";
import { choiceCard } from "./choiceStyles";
import { SettingsCard } from "./SettingsCard";

/** A short exchange in each language, shown in its own script and direction. */
const samples: Record<Language, { incoming: string; outgoing: string }> = {
  en: { incoming: "Are the slides ready?", outgoing: "Hi! The slides are ready." },
  ar: { incoming: "هل العرض جاهز؟", outgoing: "مرحبًا! العرض جاهز." },
};

/** Settings › Language: English or Arabic. Saved to the account, so emails and texts match. */
export function LanguageSettings() {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();

  return (
    <SettingsCard title={t("settings.language.title")} description={t("settings.language.description")}>
      <RadioGroup.Root
        value={language}
        onValueChange={(value) => void changeLanguage(value as Language)}
        aria-label={t("settings.language.title")}
        className="grid gap-3 sm:grid-cols-2"
      >
        {(Object.keys(LANGUAGES) as Language[]).map((code) => (
          <RadioGroup.Item key={code} value={code} className={choiceCard}>
            {/* Two bubbles in that language, laid out the way it reads. */}
            <span
              aria-hidden="true"
              dir={LANGUAGES[code].dir}
              lang={code}
              className="thread-wallpaper flex h-28 flex-col justify-end gap-1.5 rounded-2xl bg-surface p-3 ring-1 ring-line"
            >
              <span className="w-fit max-w-full truncate rounded-2xl rounded-es-md bg-bubble-in px-3 py-1.5 text-[0.8125rem] text-bubble-in-fg shadow-soft ring-1 ring-line">
                {samples[code].incoming}
              </span>
              <span className="bubble-out ms-auto w-fit max-w-full truncate rounded-2xl rounded-ee-md px-3 py-1.5 text-[0.8125rem]">
                {samples[code].outgoing}
              </span>
            </span>
            <span className="mt-2.5 flex items-center justify-between gap-2 px-1.5 pb-0.5">
              <span>
                <span lang={code} className="block text-[0.9375rem] font-bold text-fg">
                  {LANGUAGES[code].name}
                </span>
                <span className="block text-xs text-fg-muted">{t(`settings.language.${LANGUAGES[code].dir}`)}</span>
              </span>
              <ChoiceCheck />
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </SettingsCard>
  );
}
