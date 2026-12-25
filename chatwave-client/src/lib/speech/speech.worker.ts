import { env, pipeline, Tensor } from "@huggingface/transformers";
// The engine's runtime is served with the app, not from someone else's CDN.
import runtimeModule from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import runtimeBinary from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { isSilent, timeWords, type SpeechChunk } from "./align";
import { SAMPLE_RATE, type TranscribeEvent, type TranscribeRequest } from "./models";

/**
 * The speech engine. It runs off the main thread so the app stays responsive: it loads a
 * Whisper model (downloaded once, then kept by the browser), works out which of the app's
 * languages is being spoken, and writes down what it hears.
 */

// Just the parts of the library's speech pipeline used here.
interface SpeechPipeline {
  (audio: Float32Array, options: Record<string, unknown>): Promise<{ text: string; chunks?: SpeechChunk[] }>;
  processor: (audio: Float32Array) => Promise<{ input_features: unknown }>;
  model: {
    (inputs: Record<string, unknown>): Promise<{ logits: { data: Float32Array } }>;
    generation_config: { decoder_start_token_id: number; lang_to_id?: Record<string, number> };
  };
}

interface FileProgress {
  status: string;
  file?: string;
  loaded?: number;
  total?: number;
}

const scope = self as unknown as {
  postMessage: (event: TranscribeEvent) => void;
  onmessage: ((event: MessageEvent<TranscribeRequest>) => void) | null;
};

// Models can be served from your own address instead of the Hugging Face hub.
const modelsUrl = import.meta.env.VITE_SPEECH_MODELS_URL as string | undefined;
if (modelsUrl) env.remoteHost = modelsUrl.endsWith("/") ? modelsUrl : `${modelsUrl}/`;
env.allowLocalModels = false;
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = { mjs: runtimeModule, wasm: runtimeBinary };

let loaded: { model: string; pipe: Promise<SpeechPipeline> } | null = null;

/** Loads a model (or reuses the one in memory), reporting how much has been downloaded. */
function load(model: string, onProgress: (fraction: number) => void): Promise<SpeechPipeline> {
  if (loaded?.model === model) return loaded.pipe;

  const files = new Map<string, { loaded: number; total: number }>();
  const pipe = pipeline("automatic-speech-recognition", model, {
    device: "wasm",
    dtype: "q8",
    progress_callback: (event: FileProgress) => {
      // The model's weights are what take time; small config files would skew the total.
      if (event.status !== "progress" || !event.file?.endsWith(".onnx") || !event.total) return;
      files.set(event.file, { loaded: event.loaded ?? 0, total: event.total });
      let done = 0;
      let all = 0;
      for (const file of files.values()) {
        done += file.loaded;
        all += file.total;
      }
      onProgress(all > 0 ? done / all : 0);
    },
  } as Record<string, unknown>) as unknown as Promise<SpeechPipeline>;

  loaded = { model, pipe };
  // A failed load (offline, for instance) shouldn't be remembered.
  pipe.catch(() => {
    if (loaded?.pipe === pipe) loaded = null;
  });
  return pipe;
}

/**
 * Which of the candidate languages is being spoken: Whisper's first prediction after
 * "start of transcript" is a language, so compare its scores for the candidates.
 */
async function detectLanguage(pipe: SpeechPipeline, audio: Float32Array, candidates: string[]): Promise<string> {
  const config = pipe.model.generation_config;
  const known = candidates.filter((code) => config.lang_to_id?.[`<|${code}|>`] !== undefined);
  if (known.length < 2) return known[0] ?? candidates[0] ?? "en";

  const features = await pipe.processor(audio.subarray(0, SAMPLE_RATE * 30));
  const start = new Tensor("int64", BigInt64Array.from([BigInt(config.decoder_start_token_id)]), [1, 1]);
  const { logits } = await pipe.model({ input_features: features.input_features, decoder_input_ids: start });

  let best = known[0];
  for (const code of known) {
    if (logits.data[config.lang_to_id![`<|${code}|>`]] > logits.data[config.lang_to_id![`<|${best}|>`]]) best = code;
  }
  return best;
}

async function transcribe(request: TranscribeRequest): Promise<void> {
  const { id, audio, model, candidates } = request;
  const pipe = await load(model, (progress) => scope.postMessage({ id, type: "loading", progress }));
  if (audio.length === 0 || isSilent(audio, SAMPLE_RATE)) {
    scope.postMessage({ id, type: "done", text: "", language: request.language ?? "", words: [] });
    return;
  }
  scope.postMessage({ id, type: "listening" });

  const language = request.language ?? (await detectLanguage(pipe, audio, candidates));
  // Whisper hears 30 seconds at a time; longer recordings are done in overlapping pieces.
  const output = await pipe(audio, {
    language,
    task: "transcribe",
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: true,
  });
  const words = timeWords(output.chunks ?? [], audio, SAMPLE_RATE);

  scope.postMessage({ id, type: "done", text: output.text.trim(), language, words });
}

// One at a time, in the order asked.
let queue: Promise<void> = Promise.resolve();

scope.onmessage = (event) => {
  const request = event.data;
  queue = queue
    .then(() => transcribe(request))
    .catch((error: unknown) => {
      scope.postMessage({ id: request.id, type: "error", message: error instanceof Error ? error.message : String(error) });
    });
};
