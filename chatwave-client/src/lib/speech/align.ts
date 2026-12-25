import type { TimedWord } from "../../types/message";

/** A stretch of speech as Whisper reports it: text, and when it starts and ends (seconds). */
export interface SpeechChunk {
  text: string;
  timestamp: [number, number | null];
}

const FRAME_MS = 20;

/** Anything quieter than this throughout is silence (Whisper tends to invent words for it). */
const SILENCE = 0.003;

/** Loudness (RMS) of each 20 ms of the recording. */
function loudness(audio: Float32Array, sampleRate: number): Float32Array {
  const size = Math.round((sampleRate * FRAME_MS) / 1000);
  const frames = new Float32Array(Math.ceil(audio.length / size));
  for (let i = 0; i < frames.length; i++) {
    let sum = 0;
    const end = Math.min(audio.length, (i + 1) * size);
    for (let j = i * size; j < end; j++) sum += audio[j] * audio[j];
    frames[i] = Math.sqrt(sum / Math.max(1, end - i * size));
  }
  return frames;
}

export function isSilent(audio: Float32Array, sampleRate: number): boolean {
  return loudness(audio, sampleRate).every((level) => level < SILENCE);
}

/**
 * When each word is said. Whisper times whole phrases; inside a phrase, words are spread
 * over the moments with sound (pauses are skipped), longer words getting more of it. Close
 * enough to follow along and to jump to a word, without a separate, larger model.
 */
export function timeWords(chunks: SpeechChunk[], audio: Float32Array, sampleRate: number): TimedWord[] {
  const frames = loudness(audio, sampleRate);
  const totalMs = frames.length * FRAME_MS;
  const words: TimedWord[] = [];

  for (const [index, chunk] of chunks.entries()) {
    const spoken = chunk.text.trim().split(/\s+/).filter(Boolean);
    if (spoken.length === 0) continue;

    const next = chunks[index + 1]?.timestamp[0];
    const heardUntil = words.at(-1)?.[2] ?? 0;
    let start = Math.min(totalMs, Math.max(heardUntil, chunk.timestamp[0] * 1000));
    let end = Math.min(totalMs, Math.max(start, (chunk.timestamp[1] ?? next ?? totalMs / 1000) * 1000));
    // Nobody speaks that fast: the times are off, so use all the room there is.
    if (end - start < spoken.length * 60) {
      start = heardUntil;
      end = Math.min(totalMs, Math.max(start, (next ?? totalMs / 1000) * 1000));
    }

    const first = Math.floor(start / FRAME_MS);
    const last = Math.max(first + 1, Math.ceil(end / FRAME_MS));
    let loudest = 0;
    for (let i = first; i < last; i++) loudest = Math.max(loudest, frames[i] ?? 0);
    const voiced: number[] = [];
    for (let i = first; i < last; i++) if ((frames[i] ?? 0) >= loudest * 0.12) voiced.push(i);

    const weights = spoken.map((word) => Array.from(word).length + 1);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const at = (fraction: number) => {
      const frame = voiced[Math.min(voiced.length - 1, Math.floor(fraction * voiced.length))] ?? first;
      return Math.round(Math.min(end, frame * FRAME_MS));
    };

    let done = 0;
    spoken.forEach((word, i) => {
      const from = at(done / total);
      done += weights[i];
      const to = i === spoken.length - 1 ? Math.round(end) : at(done / total);
      words.push([word, from, Math.max(from, to)]);
    });
  }
  return words;
}
