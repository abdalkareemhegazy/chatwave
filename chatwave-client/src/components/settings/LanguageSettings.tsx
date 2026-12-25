import { RadioGroup } from "radix-ui";
import { useTranslation } from "react-i18next";
import { useLanguage } from "../../hooks/useLanguage";
import { LANGUAGES, type Language } from "../../i18n/languages";
import { CheckMark } from "../ui/CheckMark";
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
    <SettingsCard description={t("settings.language.description")}>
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
              className="relative icon-pattern flex h-28 flex-col items-start justify-center gap-1.5 overflow-hidden rounded-md bg-chat px-3 text-sm"
            >
              <span className="max-w-full truncate rounded-bubble rounded-ss-none bg-bubble-in px-2.5 py-1.5 shadow-bubble">{samples[code].incoming}</span>
              <span className="max-w-full self-end truncate rounded-bubble rounded-se-none bg-bubble-out px-2.5 py-1.5 shadow-bubble">{samples[code].outgoing}</span>
            </span>
            <span className="mt-2 flex items-center justify-between gap-2 px-1 py-0.5">
              <span>
                <span lang={code} className="block text-[0.9375rem]">
                  {LANGUAGES[code].name}
                </span>
                <span className="block text-[0.8125rem] text-fg-subtle">{t(`settings.language.${LANGUAGES[code].dir}`)}</span>
              </span>
              <CheckMark checked={language === code} />
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </SettingsCard>
  );
}
