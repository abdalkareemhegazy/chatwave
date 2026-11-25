import { getMedia } from "../../api/messages";

/** How many downloaded recordings to keep while the app is open. */
const KEEP = 40;

// Recordings never change, so each is downloaded once. A Map keeps insertion order, which
// makes the first key the one used longest ago.
const recordings = new Map<number, Promise<Blob>>();

/** The audio of a voice message (downloaded with your sign-in, then kept in memory). */
export function loadRecording(mediaId: number): Promise<Blob> {
  const known = recordings.get(mediaId);
  if (known) {
    recordings.delete(mediaId);
    recordings.set(mediaId, known);
    return known;
  }

  const download = getMedia(mediaId);
  recordings.set(mediaId, download);
  // A failed download shouldn't be remembered: the next try starts again.
  download.catch(() => recordings.delete(mediaId));

  if (recordings.size > KEEP) {
    const oldest = recordings.keys().next().value;
    if (oldest !== undefined) recordings.delete(oldest);
  }
  return download;
}

/** When a session ends: the next person on this tab gets none of them. */
export function forgetRecordings() {
  recordings.clear();
}
