import { RadioGroup } from "radix-ui";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { useUIStore, type ThemePreference } from "../../stores/uiStore";
import { CheckMark } from "../ui/CheckMark";
import { choiceCard } from "./choiceStyles";
import { SettingsCard } from "./SettingsCard";

const options: ThemePreference[] = ["light", "dark", "system"];

/** Settings › Appearance: light, dark or match the device. Saved on this device only. */
export function AppearanceSettings() {
  const { t } = useTranslation();
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);

  return (
    <SettingsCard title={t("settings.appearance.title")} description={t("settings.appearance.description")}>
      <RadioGroup.Root
        value={theme}
        onValueChange={(value) => setTheme(value as ThemePreference)}
        aria-label={t("settings.appearance.title")}
        className="grid grid-cols-3 gap-3"
      >
        {options.map((option) => (
          <RadioGroup.Item key={option} value={option} className={choiceCard}>
            <span aria-hidden="true" className="relative block h-24 w-full overflow-hidden rounded-md border border-line sm:h-28">
              {option === "system" ? (
                <>
                  <Preview theme="light" />
                  {/* The dark half, cut on the diagonal. */}
                  <Preview theme="dark" className="[clip-path:polygon(100%_0,100%_100%,0_100%)]" />
                </>
              ) : (
                <Preview theme={option} />
              )}
            </span>
            <span className="my-auto flex w-full flex-col items-center gap-2 px-1 pt-2 pb-0.5 text-center text-sm sm:flex-row sm:justify-between sm:text-start">
              {t(`settings.appearance.${option}`)}
              <CheckMark checked={theme === option} />
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </SettingsCard>
  );
}

/** ChatWave in miniature: the rail, the chat list and a conversation, in one theme's colors. */
function Preview({ theme, className }: { theme: "light" | "dark"; className?: string }) {
  return (
    <span className={cn(theme, "absolute inset-0 flex bg-surface", className)}>
      <span className="flex w-3 flex-col items-center gap-1.5 border-e border-line bg-surface-2 pt-1.5">
        <span className="size-1.5 rounded-full bg-primary" />
        <span className="size-1.5 rounded-full bg-fg/20" />
        <span className="size-1.5 rounded-full bg-fg/20" />
      </span>
      <span className="hidden w-11 flex-col gap-1.5 border-e border-line p-1.5 sm:flex">
        {[0, 1, 2, 3].map((row) => (
          <span key={row} className="flex items-center gap-1">
            <span className="size-2.5 shrink-0 rounded-full bg-fg/15" />
            <span className="h-1 flex-1 rounded-full bg-fg/15" />
          </span>
        ))}
      </span>
      <span className="flex flex-1 flex-col justify-end gap-1.5 bg-chat p-1.5">
        <span className="h-3 w-3/5 rounded-sm bg-bubble-in shadow-bubble" />
        <span className="ms-auto h-3 w-1/2 rounded-sm bg-bubble-out shadow-bubble" />
        <span className="h-3 w-2/5 rounded-sm bg-bubble-in shadow-bubble" />
        <span className="mt-0.5 h-3 w-full rounded-full bg-surface" />
      </span>
    </span>
  );
}
