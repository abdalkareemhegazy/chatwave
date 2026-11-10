import { RadioGroup } from "radix-ui";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { useUIStore, type ThemePreference } from "../../stores/uiStore";
import { ChoiceCheck } from "./ChoiceCheck";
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
            <span aria-hidden="true" className="relative block h-24 overflow-hidden rounded-2xl ring-1 ring-black/5 sm:h-28">
              {option === "system" ? (
                <>
                  <Preview dark={false} />
                  {/* The dark half, cut on the diagonal. */}
                  <Preview dark className="[clip-path:polygon(100%_0,100%_100%,0_100%)]" />
                </>
              ) : (
                <Preview dark={option === "dark"} />
              )}
            </span>
            <span className="mt-2.5 flex min-h-6 items-center justify-between gap-2 px-1.5 pb-0.5 text-sm font-semibold text-fg">
              {t(`settings.appearance.${option}`)}
              <ChoiceCheck />
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </SettingsCard>
  );
}

/** ChatWave in miniature: the rail, the chat list and a conversation, in one theme's colors. */
function Preview({ dark, className }: { dark: boolean; className?: string }) {
  const panel = dark ? "bg-[#1b1b2b]" : "bg-white";
  const mark = dark ? "bg-white/15" : "bg-[#14122b]/12";

  return (
    <span
      className={cn(
        "absolute inset-0 flex gap-1 p-1.5",
        dark
          ? "bg-[#07070e] bg-[radial-gradient(5rem_4rem_at_0%_0%,rgb(124_92_255/0.5),transparent)]"
          : "bg-[#f1f0fa] bg-[radial-gradient(5rem_4rem_at_0%_0%,rgb(124_92_255/0.35),transparent)]",
        className,
      )}
    >
      <span className={cn("flex w-2.5 flex-col items-center gap-1 rounded-md pt-1", panel)}>
        <span className="size-1.5 rounded-full bg-[#7a4dfb]" />
        <span className={cn("size-1 rounded-full", mark)} />
      </span>
      <span className={cn("hidden w-9 flex-col gap-1 rounded-md p-1 sm:flex", panel)}>
        <span className={cn("h-1.5 w-full rounded-full", mark)} />
        <span className="h-1.5 w-full rounded-full bg-[#7a4dfb]/35" />
        <span className={cn("h-1.5 w-4/5 rounded-full", mark)} />
      </span>
      <span className={cn("flex flex-1 flex-col justify-end gap-1.5 rounded-md p-1.5", dark ? "bg-white/5" : "bg-white/55")}>
        <span className={cn("h-2.5 w-3/5 rounded-full", dark ? "bg-[#26263a]" : "bg-white shadow-[0_0_0_1px_rgb(20_18_43/0.08)]")} />
        <span className="ms-auto h-2.5 w-2/5 rounded-full bg-linear-to-br from-[#7a4dfb] to-[#4b5ff0]" />
        <span className={cn("mt-0.5 h-3 w-full rounded-full", panel, !dark && "shadow-[0_0_0_1px_rgb(20_18_43/0.08)]")} />
      </span>
    </span>
  );
}
