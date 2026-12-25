import type { SpeechModel } from "../../stores/uiStore";
import type { TimedWord } from "../../types/message";

/**
 * ChatWave's speech engine runs OpenAI's open Whisper models inside the browser, so voice
 * messages are converted to text on the device and never sent to a service. Each model is
 * downloaded once (from VITE_SPEECH_MODELS_URL, or the Hugging Face hub) and kept by the
 * browser. Larger models hear more accurately, Arabic especially, and take longer.
 */
export const SPEECH_MODELS: Record<SpeechModel, { id: string; megabytes: number }> = {
  fast: { id: "onnx-community/whisper-tiny", megabytes: 39 },
  balanced: { id: "onnx-community/whisper-base", megabytes: 73 },
  accurate: { id: "onnx-community/whisper-small", megabytes: 238 },
};

/** Whisper listens at 16,000 samples a second, one channel. */
export const SAMPLE_RATE = 16_000;

/** Where the browser keeps downloaded models (the library's cache name). */
export const MODEL_CACHE = "transformers-cache";

/** What the page asks the engine's worker to do. Without audio, it only gets the model ready. */
export interface TranscribeRequest {
  id: number;
  /** Mono audio at SAMPLE_RATE. */
  audio: Float32Array;
  model: string;
  /** The language spoken, or null to work it out from `candidates`. */
  language: string | null;
  /** The languages it could be (the app's languages). */
  candidates: string[];
}

/** What the worker reports back. */
export type TranscribeEvent =
  | { id: number; type: "loading"; progress: number }
  | { id: number; type: "listening" }
  | { id: number; type: "done"; text: string; language: string; words: TimedWord[] }
  | { id: number; type: "error"; message: string };
