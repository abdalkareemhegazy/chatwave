import type { Transcript } from "../../types/message";

/**
 * Text converted from voice messages that isn't on the server: converted before ChatWave
 * saved it there, or while the server couldn't be reached. Remembered on this device only.
 */
const STORAGE_KEY = "chatwave-transcripts";
const KEEP = 200;

type Saved = Record<string, Transcript>;

function read(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
}

export function savedTranscript(messageId: number): Transcript | null {
  return read()[messageId] ?? null;
}

export function saveTranscript(messageId: number, transcript: Transcript) {
  try {
    const all = read();
    delete all[messageId];
    all[messageId] = transcript;
    // Message ids only grow, so the smallest keys are the oldest messages.
    const ids = Object.keys(all).sort((a, b) => Number(a) - Number(b));
    for (const id of ids.slice(0, Math.max(0, ids.length - KEEP))) delete all[id];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage is full or unavailable: the text simply isn't remembered.
  }
}

/** When a session ends, so the next person on this device doesn't find them. */
export function clearTranscripts() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable
  }
}
