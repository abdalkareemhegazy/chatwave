import { useCallback, useEffect, useRef, useState } from "react";
import { getReady, transcribe } from "../lib/speech/engine";
import { useUIStore } from "../stores/uiStore";
import {
  currentLevel,
  LIVE_BARS,
  meter,
  microphoneProblem,
  openMicrophone,
  pickFormat,
  recordingObstacle,
  SAMPLE_MS,
  type RecorderProblem,
} from "./useVoiceRecorder";

/** Longest dictation. */
const MAX_MS = 3 * 60 * 1000;

/** Whisper hears 30 seconds at once; after that, words appear when you finish instead of live. */
const LIVE_MS = 28_000;

/** Wait for at least this much new speech before listening again. */
const STEP_MS = 1500;

interface Session {
  stream: MediaStream;
  recorder: MediaRecorder;
  context: AudioContext | null;
  startedAt: number;
  chunks: Blob[];
  levels: number[];
  timer: number;
  /** How far into the recording the last live pass got. */
  heardMs: number;
  busy: boolean;
  over: boolean;
}

/**
 * Speaking instead of typing. While you talk, the speech engine keeps re-reading what it
 * has heard so words appear as you go; finishing reads everything once more, carefully.
 * It all happens on this device, and the sound isn't kept.
 */
export function useDictation({
  onText,
  onProblem,
}: {
  onText: (text: string) => void;
  onProblem: (problem: RecorderProblem | "no-speech" | "engine") => void;
}) {
  const [status, setStatus] = useState<"idle" | "starting" | "listening" | "finishing">("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [heard, setHeard] = useState("");
  /** 0 to 1 while the engine downloads for the first time, else null. */
  const [download, setDownload] = useState<number | null>(null);
  const session = useRef<Session | null>(null);
  const mounted = useRef(true);
  const handlers = useRef({ onText, onProblem });
  useEffect(() => {
    handlers.current = { onText, onProblem };
  });

  const release = useCallback((current: Session) => {
    current.over = true;
    window.clearInterval(current.timer);
    if (current.recorder.state !== "inactive") current.recorder.stop();
    current.stream.getTracks().forEach((track) => track.stop());
    void current.context?.close().catch(() => {});
  }, []);

  const reset = useCallback(() => {
    session.current = null;
    if (!mounted.current) return;
    setStatus("idle");
    setElapsedMs(0);
    setLevels([]);
    setHeard("");
    setDownload(null);
  }, []);

  const listenAgain = useCallback(async (current: Session) => {
    const elapsed = performance.now() - current.startedAt;
    if (current.busy || current.over || elapsed > LIVE_MS || elapsed - current.heardMs < STEP_MS || current.chunks.length === 0) return;
    current.busy = true;
    current.heardMs = elapsed;
    try {
      const { text } = await transcribe(new Blob(current.chunks, { type: current.recorder.mimeType }), {
        model: useUIStore.getState().speechModel,
      });
      if (!current.over && mounted.current && text) setHeard(text);
    } catch {
      // The live preview is a bonus; finishing reports real problems.
    } finally {
      current.busy = false;
    }
  }, []);

  const finish = useCallback(async () => {
    const current = session.current;
    if (!current || current.over) return;
    setStatus("finishing");
    const stopped = new Promise<void>((resolve) => current.recorder.addEventListener("stop", () => resolve(), { once: true }));
    release(current);
    await stopped;

    let text = "";
    let problem: "no-speech" | "engine" = "no-speech";
    try {
      const recording = new Blob(current.chunks, { type: current.recorder.mimeType });
      text = (await transcribe(recording, { model: useUIStore.getState().speechModel })).text;
    } catch {
      problem = "engine";
    }
    // Cancelled (or the conversation was closed) meanwhile.
    if (session.current !== current || !mounted.current) return;
    reset();
    if (text) handlers.current.onText(text);
    else handlers.current.onProblem(problem);
  }, [release, reset]);

  const cancel = useCallback(() => {
    const current = session.current;
    if (current) release(current);
    reset();
  }, [release, reset]);

  const start = useCallback(async () => {
    if (session.current || status !== "idle") return;
    const obstacle = recordingObstacle();
    if (obstacle) {
      handlers.current.onProblem(obstacle);
      return;
    }
    setStatus("starting");

    let stream: MediaStream;
    try {
      stream = await openMicrophone();
    } catch (error) {
      reset();
      handlers.current.onProblem(microphoneProblem(error));
      return;
    }
    if (!mounted.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType: pickFormat(), audioBitsPerSecond: 48_000 });
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      reset();
      handlers.current.onProblem("unsupported");
      return;
    }

    const loudness = meter(stream);
    const buffer = loudness ? new Float32Array(loudness.analyser.fftSize) : null;
    const current: Session = {
      stream,
      recorder,
      context: loudness?.context ?? null,
      startedAt: performance.now(),
      chunks: [],
      levels: [],
      heardMs: 0,
      busy: false,
      over: false,
      timer: window.setInterval(() => {
        const elapsed = performance.now() - current.startedAt;
        if (loudness && buffer) current.levels.push(currentLevel(loudness.analyser, buffer));
        setElapsedMs(elapsed);
        setLevels(current.levels.slice(-LIVE_BARS));
        if (elapsed >= MAX_MS) void finish();
      }, SAMPLE_MS),
    };
    session.current = current;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) current.chunks.push(event.data);
      void listenAgain(current);
    };
    recorder.start(500);
    setStatus("listening");

    // Start loading the engine now; the first time, that includes downloading it.
    current.busy = true;
    getReady({ model: useUIStore.getState().speechModel, onLoading: (progress) => !current.over && setDownload(progress) })
      .catch(() => {
        if (session.current !== current) return;
        release(current);
        reset();
        handlers.current.onProblem("engine");
      })
      .finally(() => {
        current.busy = false;
        if (!current.over && mounted.current) setDownload(null);
      });
  }, [finish, listenAgain, release, reset, status]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (session.current) release(session.current);
      session.current = null;
    };
  }, [release]);

  return { status, elapsedMs, levels, heard, download, start, finish, cancel };
}
