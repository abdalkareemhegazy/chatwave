import type { ComponentType } from "react";
import { AudioLines, Bell, KeyRound, Languages, MonitorSmartphone, Palette, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { AccountSettings } from "./AccountSettings";
import { AppearanceSettings } from "./AppearanceSettings";
import { DevicesSettings } from "./DevicesSettings";
import { LanguageSettings } from "./LanguageSettings";
import { NotificationSettings } from "./NotificationSettings";
import { PrivacySettings } from "./PrivacySettings";
import { ProfileSettings } from "./ProfileSettings";
import { VoiceSettings } from "./VoiceSettings";

export type SettingsCategoryId = "profile" | "account" | "privacy" | "language" | "appearance" | "voice" | "notifications" | "devices";

export interface SettingsCategory {
  /** Part of the URL (/settings/<id>), and where its title and description live in the translations. */
  id: SettingsCategoryId;
  icon: LucideIcon;
  /** The gradient of its icon tile (full class names, so Tailwind can see them). */
  tint: string;
  page: ComponentType;
}

/**
 * Every settings page, in menu order. Each one has its own URL.
 * To add a category, build its page component, add it here, and add
 * "settings.categories.<id>" (title, description) to the translations. Give it a tint too.
 */
export const settingsCategories: SettingsCategory[] = [
  { id: "profile", icon: UserRound, tint: "from-violet-500 to-indigo-600", page: ProfileSettings },
  { id: "account", icon: KeyRound, tint: "from-amber-600 to-orange-600", page: AccountSettings },
  { id: "privacy", icon: ShieldCheck, tint: "from-emerald-600 to-teal-700", page: PrivacySettings },
  { id: "language", icon: Languages, tint: "from-sky-600 to-blue-700", page: LanguageSettings },
  { id: "appearance", icon: Palette, tint: "from-pink-500 to-rose-600", page: AppearanceSettings },
  { id: "voice", icon: AudioLines, tint: "from-fuchsia-600 to-purple-700", page: VoiceSettings },
  { id: "notifications", icon: Bell, tint: "from-rose-500 to-red-600", page: NotificationSettings },
  { id: "devices", icon: MonitorSmartphone, tint: "from-slate-500 to-slate-700", page: DevicesSettings },
];

export function findSettingsCategory(id: string | undefined): SettingsCategory | undefined {
  return settingsCategories.find((category) => category.id === id);
}
