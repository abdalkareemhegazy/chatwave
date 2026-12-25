/** Notes of a ring: [Hz, start, length] in seconds, then silence until it repeats. */
const TONES = {
  incoming: { every: 2600, volume: 0.16, notes: [[659, 0, 0.22], [784, 0.2, 0.22], [988, 0.4, 0.5], [784, 0.95, 0.3]] },
  outgoing: { every: 3400, volume: 0.05, notes: [[440, 0, 0.9]] },
} as const;

/** A soft two-note sound for a new message. */
export function chime() {
  try {
    const context = new AudioContext();
    [740, 988].forEach((frequency, index) => {
      const at = context.currentTime + index * 0.11;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.09, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.34);
    });
    window.setTimeout(() => void context.close().catch(() => {}), 800);
  } catch {
    // No sound here.
  }
}

/** Rings until the returned function is called. Quietly does nothing if the browser won't play sound yet. */
export function ring(tone: keyof typeof TONES): () => void {
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return () => {};
  }
  const { every, volume, notes } = TONES[tone];
  const play = () => {
    if (context.state !== "running") return;
    for (const [frequency, start, length] of notes) {
      const at = context.currentTime + start;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + length);
    }
  };
  void context.resume().then(play, () => {});
  const timer = window.setInterval(play, every);
  return () => {
    window.clearInterval(timer);
    void context.close().catch(() => {});
  };
}
