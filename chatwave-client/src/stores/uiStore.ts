import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePreference = "light" | "dark" | "system";

/** How fast voice messages play. */
export const VOICE_SPEEDS = [1, 1.25, 1.5, 2] as const;
export type VoiceSpeed = (typeof VOICE_SPEEDS)[number];

/** Which speech model converts voice messages to text on this device (see lib/speech). */
export type SpeechModel = "fast" | "balanced" | "accurate";

interface UIState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  /** Desktop: hide the conversation list while a chat is open. */
  chatListHidden: boolean;
  setChatListHidden: (hidden: boolean) => void;
  voiceSpeed: VoiceSpeed;
  setVoiceSpeed: (speed: VoiceSpeed) => void;
  speechModel: SpeechModel;
  setSpeechModel: (model: SpeechModel) => void;
}

// The "chatwave-ui" key is also read by the inline script in index.html.
export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: "light",
      setTheme: (theme) => set({ theme }),
      chatListHidden: false,
      setChatListHidden: (chatListHidden) => set({ chatListHidden }),
      voiceSpeed: 1,
      setVoiceSpeed: (voiceSpeed) => set({ voiceSpeed }),
      speechModel: "balanced",
      setSpeechModel: (speechModel) => set({ speechModel }),
    }),
    { name: "chatwave-ui" },
  ),
);
