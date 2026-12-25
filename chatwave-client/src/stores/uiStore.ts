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
  /** Notifications on this device (the browser has to allow them too). */
  notifications: boolean;
  /** A short sound with a new message. */
  notificationSound: boolean;
  /** Show what the message says, not just who it's from. */
  notificationPreview: boolean;
  setNotifications: (change: Partial<Pick<UIState, "notifications" | "notificationSound" | "notificationPreview">>) => void;
  voiceSpeed: VoiceSpeed;
  setVoiceSpeed: (speed: VoiceSpeed) => void;
  speechModel: SpeechModel;
  setSpeechModel: (model: SpeechModel) => void;
  /** Write the text under voice messages without being asked (once an engine is downloaded). */
  autoTranscribe: boolean;
  setAutoTranscribe: (on: boolean) => void;
  /** Engines already downloaded to this device: nothing large is downloaded unasked. */
  speechDownloaded: SpeechModel[];
  /** Null when they've been removed. */
  setSpeechDownloaded: (model: SpeechModel | null) => void;
}

// The "chatwave-ui" key is also read by the inline script in index.html.
export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: "light",
      setTheme: (theme) => set({ theme }),
      chatListHidden: false,
      setChatListHidden: (chatListHidden) => set({ chatListHidden }),
      notifications: false,
      notificationSound: true,
      notificationPreview: true,
      setNotifications: (change) => set(change),
      voiceSpeed: 1,
      setVoiceSpeed: (voiceSpeed) => set({ voiceSpeed }),
      speechModel: "balanced",
      setSpeechModel: (speechModel) => set({ speechModel }),
      autoTranscribe: true,
      setAutoTranscribe: (autoTranscribe) => set({ autoTranscribe }),
      speechDownloaded: [],
      setSpeechDownloaded: (model) =>
        set((state) =>
          model === null
            ? { speechDownloaded: [] }
            : state.speechDownloaded.includes(model)
              ? state
              : { speechDownloaded: [...state.speechDownloaded, model] },
        ),
    }),
    { name: "chatwave-ui" },
  ),
);
