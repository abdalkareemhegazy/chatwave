import { LANGUAGES } from "../../i18n/languages";
import { useUIStore, type SpeechModel } from "../../stores/uiStore";
import type { Transcript } from "../../types/message";
import { MODEL_CACHE, SAMPLE_RATE, SPEECH_MODELS, type TranscribeEvent, type TranscribeRequest } from "./models";

export interface TranscribeOptions {
  model: SpeechModel;
  /** Say which language is spoken, or leave it out to let the engine work it out. */
  language?: string | null;
  /** Called while the model downloads (0 to 1), which only happens the first time. */
  onLoading?: (progress: number) => void;
  /** Called once the engine starts on the recording itself. */
  onListening?: () => void;
}

interface Job {
  resolve: (transcript: Transcript) => void;
  reject: (error: Error) => void;
  options: TranscribeOptions;
}

let worker: Worker | null = null;
let nextId = 1;
const jobs = new Map<number, Job>();

/** The worker starts (and its code is downloaded) the first time something is converted. */
function engine(): Worker {
  if (worker) return worker;

  worker = new Worker(new URL("./speech.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<TranscribeEvent>) => {
    const message = event.data;
    const job = jobs.get(message.id);
    if (!job) return;

    if (message.type === "loading") job.options.onLoading?.(message.progress);
    else if (message.type === "listening") job.options.onListening?.();
    else {
      jobs.delete(message.id);
      if (message.type === "done") job.resolve({ text: message.text, language: message.language, words: message.words });
      else job.reject(new Error(message.message));
    }
  };
  // The worker itself failed (its code couldn't load, or it ran out of memory).
  worker.onerror = (event) => {
    for (const job of jobs.values()) job.reject(new Error(event.message || "The speech engine stopped."));
    jobs.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

/** Any recording the browser can play, as what Whisper listens to: one channel at 16 kHz. */
async function decode(recording: Blob): Promise<Float32Array> {
  const bytes = await recording.arrayBuffer();
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(bytes);
    const frames = Math.max(1, Math.ceil(decoded.duration * SAMPLE_RATE));
    // Rendering through an offline context resamples and mixes down to mono.
    const offline = new OfflineAudioContext(1, frames, SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    return (await offline.startRendering()).getChannelData(0).slice();
  } finally {
    void context.close().catch(() => {});
  }
}

/**
 * Converts a voice recording to text, on this device. The first use of a model downloads
 * it; after that it works offline.
 */
export async function transcribe(recording: Blob, options: TranscribeOptions): Promise<Transcript> {
  return run(await decode(recording), options);
}

/**
 * Downloads the model (the first time) and loads it, so the first words of a dictation
 * don't have to wait for it.
 */
export async function getReady(options: TranscribeOptions): Promise<void> {
  await run(new Float32Array(0), options);
}

async function run(audio: Float32Array, options: TranscribeOptions): Promise<Transcript> {
  const id = nextId++;
  const request: TranscribeRequest = {
    id,
    audio,
    model: SPEECH_MODELS[options.model].id,
    language: options.language ?? null,
    candidates: Object.keys(LANGUAGES),
  };

  const transcript = await new Promise<Transcript>((resolve, reject) => {
    jobs.set(id, { resolve, reject, options });
    engine().postMessage(request, [audio.buffer]);
  });
  useUIStore.getState().setSpeechDownloaded(options.model);
  return transcript;
}

/** Frees the space downloaded models take up; they download again when next needed. */
export async function removeDownloadedModels(): Promise<void> {
  worker?.terminate();
  worker = null;
  for (const job of jobs.values()) job.reject(new Error("The speech models were removed."));
  jobs.clear();
  useUIStore.getState().setSpeechDownloaded(null);
  if (typeof caches !== "undefined") await caches.delete(MODEL_CACHE);
}
