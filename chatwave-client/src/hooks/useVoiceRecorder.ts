import { useCallback, useEffect, useRef, useState } from "react";
import { summarize } from "../lib/voice/waveform";
import type { VoiceRecording } from "../stores/outboxStore";

/** Longest voice message (the API's limit too). Recording stops by itself here. */
export const MAX_VOICE_MS = 5 * 60 * 1000;

/** Anything shorter is almost always a slip of the finger. */
const MIN_VOICE_MS = 600;

/** How often the loudness is sampled, and how many samples the live meter shows. */
export const SAMPLE_MS = 80;
export const LIVE_BARS = 36;

export type RecorderProblem = "denied" | "no-microphone" | "insecure" | "unsupported" | "too-short" | "failed";

interface Session {
  stream: MediaStream;
  recorder: MediaRecorder;
  audioContext: AudioContext | null;
  startedAt: number;
  samples: number[];
  timer: number;
  /** Whether to hand the recording over when the recorder stops, or throw it away. */
  keep: boolean;
}

/** Opus where the browser has it (Chrome, Edge, Firefox); MP4 in Safari. */
export function pickFormat(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
}

/** The microphone, cleaned up for speech. */
export function openMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
}

/** Why the microphone couldn't be opened. */
export function microphoneProblem(error: unknown): RecorderProblem {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  return name === "NotFoundError" ? "no-microphone" : "failed";
}

/** How loud it is right now, 0 to 1. Speech rarely passes 0.3 RMS; scaled so normal talking fills the meter. */
export function currentLevel(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>): number {
  analyser.getFloatTimeDomainData(buffer);
  let sum = 0;
  for (const value of buffer) sum += value * value;
  return Math.min(1, Math.sqrt(sum / buffer.length) * 3.2);
}

/** Something to measure loudness with (the live meter and the saved waveform), if available. */
export function meter(stream: MediaStream): { context: AudioContext; analyser: AnalyserNode } | null {
  try {
    const context = new AudioContext();
    void context.resume().catch(() => {}); // Safari starts it paused.
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    return { context, analyser };
  } catch {
    return null;
  }
}

/** What stops this page from recording at all, if anything. Browsers keep the microphone for https addresses. */
export function recordingObstacle(): "insecure" | "unsupported" | null {
  if (!window.isSecureContext) return "insecure";
  return typeof navigator.mediaDevices?.getUserMedia === "function" && typeof MediaRecorder !== "undefined" ? null : "unsupported";
}

/**
 * Records a voice message from the microphone: start, then stop (to keep it) or cancel.
 * While recording it reports the time and the loudness, for a live meter.
 */
export function useVoiceRecorder({
  onFinish,
  onProblem,
}: {
  onFinish: (recording: VoiceRecording) => void;
  onProblem: (problem: RecorderProblem) => void;
}) {
  const [status, setStatus] = useState<"idle" | "starting" | "recording">("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const session = useRef<Session | null>(null);
  const mounted = useRef(true);
  // The latest callbacks, without restarting anything when they change.
  const handlers = useRef({ onFinish, onProblem });
  useEffect(() => {
    handlers.current = { onFinish, onProblem };
  });

  const release = useCallback((current: Session) => {
    window.clearInterval(current.timer);
    current.stream.getTracks().forEach((track) => track.stop());
    void current.audioContext?.close().catch(() => {});
    if (session.current === current) session.current = null;
    setStatus("idle");
    setElapsedMs(0);
    setLevels([]);
  }, []);

  const finish = useCallback((keep: boolean) => {
    const current = session.current;
    if (!current) return;
    current.keep = keep;
    if (current.recorder.state !== "inactive") current.recorder.stop();
  }, []);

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
      setStatus("idle");
      handlers.current.onProblem(microphoneProblem(error));
      return;
    }

    if (!mounted.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    let recorder: MediaRecorder;
    try {
      // Speech needs little: about a megabyte for five minutes.
      recorder = new MediaRecorder(stream, { mimeType: pickFormat(), audioBitsPerSecond: 32_000 });
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      setStatus("idle");
      handlers.current.onProblem("unsupported");
      return;
    }

    const loudness = meter(stream);
    const analyser = loudness?.analyser ?? null;
    const buffer = analyser ? new Float32Array(analyser.fftSize) : null;

    const chunks: Blob[] = [];
    const current: Session = {
      stream,
      recorder,
      audioContext: loudness?.context ?? null,
      startedAt: performance.now(),
      samples: [],
      keep: false,
      timer: window.setInterval(() => {
        const elapsed = performance.now() - current.startedAt;
        if (analyser && buffer) {
          current.samples.push(currentLevel(analyser, buffer));
        }
        setElapsedMs(elapsed);
        setLevels(current.samples.slice(-LIVE_BARS));
        if (elapsed >= MAX_VOICE_MS) finish(true);
      }, SAMPLE_MS),
    };
    session.current = current;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      release(current);
      handlers.current.onProblem("failed");
    };
    recorder.onstop = () => {
      const durationMs = performance.now() - current.startedAt;
      const samples = current.samples;
      const keep = current.keep;
      release(current);
      if (!keep) return;

      const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || "audio/webm" });
      if (durationMs < MIN_VOICE_MS || blob.size === 0) {
        handlers.current.onProblem("too-short");
        return;
      }
      handlers.current.onFinish({ blob, durationMs: Math.min(durationMs, MAX_VOICE_MS), waveform: summarize(samples) });
    };

    recorder.start();
    setStatus("recording");
  }, [finish, release, status]);

  // Leaving the conversation mid-recording throws the recording away and frees the microphone.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const current = session.current;
      if (!current) return;
      current.keep = false;
      window.clearInterval(current.timer);
      current.recorder.onstop = null;
      if (current.recorder.state !== "inactive") current.recorder.stop();
      current.stream.getTracks().forEach((track) => track.stop());
      void current.audioContext?.close().catch(() => {});
      session.current = null;
    };
  }, []);

  return {
    status,
    elapsedMs,
    /** Recent loudness, 0 to 1, oldest first. */
    levels,
    start,
    /** Stop and keep the recording (it arrives through onFinish). */
    stop: useCallback(() => finish(true), [finish]),
    /** Stop and throw the recording away. */
    cancel: useCallback(() => finish(false), [finish]),
  };
}
