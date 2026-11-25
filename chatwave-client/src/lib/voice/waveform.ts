/** How many bars a saved waveform has (the API accepts up to 64). */
export const WAVEFORM_BARS = 48;

/** The quietest a bar is drawn, so silence still reads as a recording. */
const FLOOR = 6;

/**
 * Turns loudness samples taken while recording (0 to 1, any number of them) into the bars
 * saved with the message: 0 to 100, scaled so the loudest moment fills the height.
 */
export function summarize(samples: number[], bars: number = WAVEFORM_BARS): number[] {
  if (samples.length === 0) return Array.from({ length: bars }, () => FLOOR);

  const peaks = resample(samples, bars);
  const loudest = Math.max(...peaks, 0.0001);
  return peaks.map((peak) => Math.max(FLOOR, Math.min(100, Math.round((peak / loudest) * 100))));
}

/** A saved waveform drawn with a given number of bars (flat when there is none). */
export function fit(waveform: number[] | null | undefined, bars: number): number[] {
  if (!waveform || waveform.length === 0) return Array.from({ length: bars }, () => 30);
  return resample(waveform, bars).map((level) => Math.max(FLOOR, Math.min(100, Math.round(level))));
}

/** Each output value is the peak of the stretch of input it covers. */
function resample(values: number[], count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * values.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * values.length) / count));
    let peak = 0;
    for (let j = from; j < to && j < values.length; j++) peak = Math.max(peak, values[j]);
    return peak;
  });
}

/** "0:07", "12:40": the length of a recording, or how far into it you are. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
