import { useEffect, useState } from "react";
import { getReady, transcribe } from "../lib/speech/engine";
import { useUIStore } from "../stores/uiStore";
import { currentLevel, meter, pickFormat } from "./useVoiceRecorder";

const TICK_MS = 200;
/** Louder than this is speech. */
const SPEECH_LEVEL = 0.12;
/** A pause this long ends a sentence; without one it's cut here, as Whisper hears 30 seconds at most. */
const PAUSE_MS = 700;
const MAX_MS = 12_000;
/** How often the unfinished sentence is read again. */
const STEP_MS = 1500;
const KEEP_LINES = 2;

export interface Captions {
  lines: string[];
  /** The sentence being said. */
  current: string;
  /** 0 to 1 while the speech engine downloads (the first time), else null. */
  download: number | null;
  failed: boolean;
}

const NOTHING: Captions = { lines: [], current: "", download: null, failed: false };

/**
 * What the other person says in a call, as text. It's read on this device by the same
 * engine as voice messages, so nobody else hears the call.
 */
export function useCaptions(stream: MediaStream | null, on: boolean): Captions {
  const [captions, setCaptions] = useState<Captions>(NOTHING);

  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!on || !track) return;
    const sound = new MediaStream([track]);
    const loudness = meter(sound);
    const buffer = loudness ? new Float32Array(loudness.analyser.fftSize) : null;
    let stopped = false;
    let busy = false;
    let recorder: MediaRecorder | null = null;
    let segment = { startedAt: 0, spokeAt: 0, readAt: 0, chunks: [] as Blob[] };
    // Finished sentences are read in order.
    let reading = Promise.resolve();
    const update = (change: (captions: Captions) => Captions) => !stopped && setCaptions(change);
    const read = (chunks: Blob[], type: string) => transcribe(new Blob(chunks, { type }), { model: useUIStore.getState().speechModel });

    const begin = () => {
      const mine = { startedAt: performance.now(), spokeAt: 0, readAt: performance.now(), chunks: [] as Blob[] };
      segment = mine;
      recorder = new MediaRecorder(sound, { mimeType: pickFormat() });
      recorder.ondataavailable = ({ data }) => data.size > 0 && mine.chunks.push(data);
      recorder.start(400);
    };

    const close = (keep: boolean) => {
      const done = recorder;
      const { chunks } = segment;
      if (!done || done.state === "inactive") return;
      done.onstop = () => {
        if (!keep || stopped) return;
        reading = reading.then(async () => {
          const { text } = await read(chunks, done.mimeType).catch(() => ({ text: "" }));
          update((now) => ({ ...now, current: "", lines: text ? [...now.lines, text].slice(-KEEP_LINES) : now.lines }));
        });
      };
      done.stop();
    };

    const tick = () => {
      const now = performance.now();
      const level = loudness && buffer ? currentLevel(loudness.analyser, buffer) : 1;
      if (level > SPEECH_LEVEL) segment.spokeAt = now;
      const length = now - segment.startedAt;
      if (!segment.spokeAt) {
        // Silence so far: start afresh now and then, so sentences don't begin with it.
        if (length > 2500) {
          close(false);
          begin();
        }
      } else if (now - segment.spokeAt > PAUSE_MS || length > MAX_MS) {
        close(true);
        begin();
      } else if (!busy && now - segment.readAt > STEP_MS && segment.chunks.length > 0) {
        busy = true;
        segment.readAt = now;
        const reader = segment;
        read([...segment.chunks], recorder?.mimeType ?? "")
          .then(({ text }) => reader === segment && update((captions) => ({ ...captions, current: text })))
          .catch(() => {})
          .finally(() => {
            busy = false;
          });
      }
    };

    let timer = 0;
    getReady({ model: useUIStore.getState().speechModel, onLoading: (download) => update((now) => ({ ...now, download })) })
      .then(() => {
        if (stopped) return;
        update(() => NOTHING);
        begin();
        timer = window.setInterval(tick, TICK_MS);
      })
      .catch(() => update(() => ({ ...NOTHING, failed: true })));

    return () => {
      stopped = true;
      window.clearInterval(timer);
      if (recorder && recorder.state !== "inactive") recorder.stop();
      void loudness?.context.close().catch(() => {});
      setCaptions(NOTHING);
    };
  }, [stream, on]);

  return captions;
}
