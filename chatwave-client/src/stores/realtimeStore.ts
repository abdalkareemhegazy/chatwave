import { create } from "zustand";
import type { Activity } from "../api/realtime";

export interface PersonActivity {
  userId: number;
  name: string;
  activity: Exclude<Activity, "idle">;
}

interface RealtimeState {
  /** Changes arrive by themselves; when false, the app checks for them every few seconds. */
  connected: boolean;
  setConnected: (connected: boolean) => void;
  /** Who's typing or recording, by conversation. */
  activity: Record<number, PersonActivity[]>;
  setActivity: (conversationId: number, person: { userId: number; name: string }, activity: Activity) => void;
}

/** "Typing…" goes away by itself if nothing more is heard (the app repeats it every 3 seconds). */
const ACTIVITY_MS = 6_000;
const timers = new Map<string, number>();

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  connected: false,
  setConnected: (connected) => set(connected ? { connected } : { connected, activity: {} }),
  activity: {},
  setActivity: (conversationId, { userId, name }, activity) => {
    const key = `${conversationId}:${userId}`;
    window.clearTimeout(timers.get(key));
    timers.delete(key);
    const others = (get().activity[conversationId] ?? []).filter((person) => person.userId !== userId);
    if (activity !== "idle") {
      others.push({ userId, name, activity });
      timers.set(key, window.setTimeout(() => get().setActivity(conversationId, { userId, name }, "idle"), ACTIVITY_MS));
    } else if (others.length === (get().activity[conversationId] ?? []).length) {
      return; // they weren't doing anything
    }
    set((state) => ({ activity: { ...state.activity, [conversationId]: others } }));
  },
}));

const nobody: PersonActivity[] = [];
export const selectActivity = (conversationId: number) => (state: RealtimeState) => state.activity[conversationId] ?? nobody;
