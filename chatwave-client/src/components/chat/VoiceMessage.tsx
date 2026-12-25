import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Captions, Loader2, Pause, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isLanguage, LANGUAGES } from "../../i18n/languages";
import { useSaveTranscript } from "../../hooks/useMessages";
import { transcribe } from "../../lib/speech/engine";
import { savedTranscript } from "../../lib/speech/transcripts";
import { cn } from "../../lib/utils";
import { loadRecording } from "../../lib/voice/recordings";
import { fit, formatDuration } from "../../lib/voice/waveform";
import type { VoiceRecording } from "../../stores/outboxStore";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { useUIStore, VOICE_SPEEDS } from "../../stores/uiStore";
import type { Message, MessageMedia, Transcript } from "../../types/message";

const BARS = 40;
/** How far an arrow key moves through a recording. */
const STEP_MS = 2000;

// Only one voice message plays at a time: starting one pauses the other.
let nowPlaying: HTMLAudioElement | null = null;

/**
 * Recordings made in the browser don't say how long they are, and until the browser has
 * worked it out it won't jump around in them. Asking for a point far past the end makes
 * it read to the end and find out.
 */
function makeSeekable(audio: HTMLAudioElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error("The recording could not be played."));
    audio.addEventListener("error", fail, { once: true });
    audio.addEventListener(
      "loadedmetadata",
      () => {
        if (Number.isFinite(audio.duration)) {
          resolve();
          return;
        }
        const settle = () => {
          audio.removeEventListener("durationchange", settle);
          audio.currentTime = 0;
          resolve();
        };
        audio.addEventListener("durationchange", settle);
        window.setTimeout(settle, 1500);
        audio.currentTime = 1e101;
      },
      { once: true },
    );
  });
}

interface VoiceMessageProps {
  /** A sent message's recording, or… */
  media?: MessageMedia | null;
  /** …one still on its way out, straight from the recorder. */
  local?: VoiceRecording;
  /** The sent message, whose text can be shown. */
  message?: Message;
  /** On your own (colored) bubble. */
  mine: boolean;
  /** The time and ticks, shown at the end of the last line. */
  meta: ReactNode;
}

/**
 * A voice message: play and pause, a waveform you can drag through, the playback speed,
 * and (once sent) converting it to text on this device.
 */
export function VoiceMessage({ media, local, message, mine, meta }: VoiceMessageProps) {
  const { t } = useTranslation();
  const speed = useUIStore((s) => s.voiceSpeed);
  const setSpeed = useUIStore((s) => s.setVoiceSpeed);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [measuredMs, setMeasuredMs] = useState(0);

  const durationMs = media?.duration_ms ?? local?.durationMs ?? measuredMs;
  const progress = durationMs > 0 ? Math.min(1, currentMs / durationMs) : 0;
  const bars = fit(media?.waveform ?? local?.waveform, BARS);
  const mediaId = media?.id;
  const localBlob = local?.blob;

  const recording = (): Promise<Blob> => {
    if (localBlob) return Promise.resolve(localBlob);
    if (mediaId !== undefined) return loadRecording(mediaId);
    return Promise.reject(new Error("No recording."));
  };

  // Leaving the conversation stops the sound and lets go of the audio.
  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        if (nowPlaying === audio) nowPlaying = null;
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  /** The audio element, downloaded and ready (the first call does the work). */
  const prepare = async (): Promise<HTMLAudioElement> => {
    if (audioRef.current) return audioRef.current;

    setLoading(true);
    try {
      const blob = await recording();
      const audio = new Audio();
      audio.preload = "auto";
      audio.addEventListener("play", () => setPlaying(true));
      audio.addEventListener("pause", () => setPlaying(false));
      audio.addEventListener("timeupdate", () => setCurrentMs(audio.currentTime * 1000));
      audio.addEventListener("ended", () => {
        audio.currentTime = 0;
        setCurrentMs(0);
      });

      const url = URL.createObjectURL(blob);
      const ready = makeSeekable(audio);
      audio.src = url;
      await ready;

      urlRef.current = url;
      audioRef.current = audio;
      if (Number.isFinite(audio.duration)) setMeasuredMs(audio.duration * 1000);
      return audio;
    } finally {
      setLoading(false);
    }
  };

  const failed = () => toast.error(t("chat.voice.loadFailed"), { id: "voice-load" });

  const toggle = async () => {
    try {
      const audio = await prepare();
      if (!audio.paused) {
        audio.pause();
        return;
      }
      if (nowPlaying && nowPlaying !== audio) nowPlaying.pause();
      nowPlaying = audio;
      audio.playbackRate = speed;
      await audio.play();
    } catch {
      failed();
    }
  };

  const seek = async (ms: number) => {
    const target = Math.max(0, Math.min(durationMs, ms));
    setCurrentMs(target);
    try {
      (await prepare()).currentTime = target / 1000;
    } catch {
      failed();
    }
  };

  const playFrom = async (ms: number) => {
    await seek(ms);
    if (audioRef.current?.paused) await toggle();
  };

  // "timeupdate" comes only four times a second: too slow to follow the words.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const audio = audioRef.current;
      if (audio && !audio.paused) setCurrentMs(audio.currentTime * 1000);
    }, 70);
    return () => window.clearInterval(timer);
  }, [playing]);

  const changeSpeed = () => {
    const next = VOICE_SPEEDS[(VOICE_SPEEDS.indexOf(speed) + 1) % VOICE_SPEEDS.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  // Like every media control, the waveform runs left to right in Arabic too.
  const seekToPointer = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || durationMs <= 0) return;
    const box = track.getBoundingClientRect();
    void seek(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * durationMs);
  };

  const onTrackKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      void seek(currentMs + (event.key === "ArrowRight" ? STEP_MS : -STEP_MS));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      void seek(event.key === "Home" ? 0 : durationMs);
    }
  };

  const Icon = loading ? Loader2 : playing ? Pause : Play;

  return (
    <div className="w-[min(17.5rem,68vw)]">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void toggle()}
          disabled={loading}
          aria-label={playing ? t("chat.voice.pause") : t("chat.voice.play")}
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full outline-none transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-ring active:scale-90",
            mine ? "bg-white text-brand-600 focus-visible:ring-white" : "bg-action text-white shadow-glow",
          )}
        >
          <Icon className={cn("size-[1.125rem]", loading && "animate-spin", !loading && !playing && "translate-x-px")} fill={loading ? "none" : "currentColor"} aria-hidden="true" />
        </button>

        <div
          ref={trackRef}
          dir="ltr"
          role="slider"
          tabIndex={0}
          aria-label={t("chat.voice.position")}
          aria-valuemin={0}
          aria-valuemax={Math.round(durationMs / 1000)}
          aria-valuenow={Math.round(currentMs / 1000)}
          aria-valuetext={t("chat.voice.positionValue", { current: formatDuration(currentMs), total: formatDuration(durationMs) })}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            seekToPointer(event);
          }}
          onPointerMove={(event) => event.buttons > 0 && seekToPointer(event)}
          onKeyDown={onTrackKeyDown}
          className={cn(
            "flex h-9 min-w-0 flex-1 cursor-pointer touch-none items-center gap-[2px] rounded-lg outline-none focus-visible:ring-2",
            mine ? "focus-visible:ring-white/80" : "focus-visible:ring-ring",
          )}
        >
          {bars.map((level, index) => (
            <span
              key={index}
              aria-hidden="true"
              style={{ height: `${Math.max(12, level)}%` }}
              className={cn(
                "min-w-0 flex-1 rounded-full transition-colors duration-150",
                (index + 0.5) / BARS <= progress ? (mine ? "bg-white" : "bg-primary") : mine ? "bg-white/40" : "bg-fg/20",
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={changeSpeed}
          aria-label={t("chat.voice.speed", { speed })}
          title={t("chat.voice.speed", { speed })}
          className={cn(
            "h-7 w-11 shrink-0 rounded-full text-xs font-bold tabular-nums outline-none transition-colors focus-visible:ring-2",
            mine ? "bg-white/20 text-white hover:bg-white/30 focus-visible:ring-white/80" : "bg-fg/8 text-fg-muted hover:bg-fg/12 hover:text-fg focus-visible:ring-ring",
          )}
        >
          <span dir="ltr">{speed}×</span>
        </button>
      </div>

      <div className={cn("mt-1 flex items-center justify-between gap-3 ps-[3.125rem] text-[0.6875rem] leading-none font-medium", mine ? "text-white/95" : "text-fg-subtle")}>
        <span className="tabular-nums" dir="ltr">
          {formatDuration(playing || currentMs > 0 ? currentMs : durationMs)}
        </span>
        <span dir="auto" className="select-none">
          {meta}
        </span>
      </div>

      {message && media && (
        <VoiceTranscript
          message={message}
          media={media}
          recording={recording}
          mine={mine}
          currentMs={playing ? currentMs : null}
          onWord={(startMs) => void playFrom(startMs)}
        />
      )}
    </div>
  );
}

type Work = { status: "loading"; progress: number } | { status: "listening" } | { status: "failed" } | null;

/** Voice messages the engine has already tried by itself since the app opened. */
const tried = new Set<number>();

/**
 * The text of a voice message. The speech engine writes it on this device: by itself for
 * messages on screen (once an engine has been downloaded), or when asked.
 */
function VoiceTranscript({
  message,
  media,
  recording,
  mine,
  currentMs,
  onWord,
}: {
  message: Message;
  media: MessageMedia;
  recording: () => Promise<Blob>;
  mine: boolean;
  /** Where playback is, or null when it isn't playing. */
  currentMs: number | null;
  onWord: (startMs: number) => void;
}) {
  const { t } = useTranslation();
  const model = useUIStore((s) => s.speechModel);
  const automatic = useUIStore((s) => s.autoTranscribe && s.speechDownloaded.includes(s.speechModel));
  const allowed = useAuthStore(selectCan("voice.transcribe"));
  const save = useSaveTranscript(message);
  const [local] = useState(() => savedTranscript(message.id));
  const transcript = media.transcript ?? local;
  const [work, setWork] = useState<Work>(null);
  const [shown, setShown] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const convert = async (language?: string) => {
    const update = (next: Work) => mounted.current && setWork(next);
    tried.add(message.id);
    update({ status: "listening" });
    try {
      const result = await transcribe(await recording(), {
        model,
        language,
        onLoading: (progress) => update({ status: "loading", progress }),
        onListening: () => update({ status: "listening" }),
      });
      // Silence has no language; the server wants one anyway.
      await save(media.id, { ...result, language: result.language || language || "en" });
      if (mounted.current) setShown(true);
      update(null);
    } catch {
      update({ status: "failed" });
    }
  };

  // Automatic: when the message comes into view and nobody has written it down yet.
  const convertRef = useRef(convert);
  useEffect(() => {
    convertRef.current = convert;
  });
  const wanted = automatic && allowed && !transcript;
  useEffect(() => {
    const element = root.current;
    if (!wanted || !element || tried.has(message.id)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || tried.has(message.id)) return;
      observer.disconnect();
      void convertRef.current();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [wanted, message.id]);

  const quiet = cn(
    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 disabled:pointer-events-none",
    mine ? "bg-white/15 text-white hover:bg-white/25 focus-visible:ring-white/80" : "bg-fg/6 text-fg-muted hover:bg-fg/10 hover:text-fg focus-visible:ring-ring",
  );
  const link = "rounded-sm font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-current";

  if (work?.status === "loading" || work?.status === "listening") {
    const percent = work.status === "loading" ? Math.round(work.progress * 100) : null;
    return (
      <div className="mt-2.5" role="status">
        <p className={cn("flex items-center gap-2 text-xs font-medium", mine ? "text-white/95" : "text-fg-muted")}>
          <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
          {percent === null ? t("chat.voice.converting") : t("chat.voice.gettingReady", { percent })}
        </p>
        {percent !== null && (
          <div className={cn("mt-2 h-1 overflow-hidden rounded-full", mine ? "bg-white/25" : "bg-fg/10")} aria-hidden="true">
            <div className={cn("h-full rounded-full transition-[width] duration-300", mine ? "bg-white" : "bg-primary")} style={{ width: `${percent}%` }} />
          </div>
        )}
      </div>
    );
  }

  const problem = work?.status === "failed" && (
    <p role="alert" className={cn("mb-2 text-xs font-medium", mine ? "text-white" : "text-danger")}>
      {t("chat.voice.convertFailed")}
    </p>
  );

  if (!transcript) {
    if (!allowed) return null;
    return (
      <div ref={root} className="mt-2.5">
        {problem}
        <button type="button" onClick={() => void convert()} className={quiet}>
          <Captions className="size-3.5" aria-hidden="true" />
          {work ? t("common.retry") : t("chat.voice.convert")}
        </button>
      </div>
    );
  }

  if (!shown) {
    return (
      <div className="mt-2.5">
        <button type="button" onClick={() => setShown(true)} className={quiet}>
          <Captions className="size-3.5" aria-hidden="true" />
          {t("chat.voice.showText")}
        </button>
      </div>
    );
  }

  const others = allowed ? Object.keys(LANGUAGES).filter((code) => code !== transcript.language) : [];

  return (
    <div className={cn("mt-2.5 border-t pt-2.5", mine ? "border-white/25" : "border-line")}>
      {problem}
      {transcript.text ? (
        <SpokenText transcript={transcript} currentMs={currentMs} mine={mine} onWord={onWord} />
      ) : (
        <p className="text-[0.9375rem] leading-relaxed italic opacity-80">{t("chat.voice.noSpeech")}</p>
      )}
      <p className={cn("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", mine ? "text-white/85" : "text-fg-subtle")}>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Captions className="size-3.5" aria-hidden="true" />
          {isLanguage(transcript.language) ? LANGUAGES[transcript.language].name : transcript.language}
        </span>
        {others.map((code) => (
          <button key={code} type="button" onClick={() => void convert(code)} className={link}>
            {t("chat.voice.tryLanguage", { language: isLanguage(code) ? LANGUAGES[code].name : code })}
          </button>
        ))}
        <button type="button" onClick={() => setShown(false)} className={link}>
          {t("chat.voice.hideText")}
        </button>
      </p>
    </div>
  );
}

/** What was said. The word being spoken is lit while it plays; selecting a word plays from there. */
function SpokenText({
  transcript,
  currentMs,
  mine,
  onWord,
}: {
  transcript: Transcript;
  currentMs: number | null;
  mine: boolean;
  onWord: (startMs: number) => void;
}) {
  const { t } = useTranslation();
  const className = "text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap";
  const words = transcript.words;

  if (!words?.length) {
    return (
      <p dir="auto" className={className}>
        {transcript.text}
      </p>
    );
  }

  const speaking = currentMs === null ? -1 : words.findLastIndex(([, start]) => start <= currentMs);

  return (
    // Keyboards jump around with the waveform's slider, so words aren't tab stops.
    <p
      dir="auto"
      title={t("chat.voice.jumpHint")}
      className={className}
      onClick={(event) => {
        const start = (event.target as HTMLElement).dataset.start;
        // Selecting text to copy it isn't asking to jump.
        if (start !== undefined && !window.getSelection()?.toString()) onWord(Number(start));
      }}
    >
      {words.map(([word, start], index) => (
        <Fragment key={index}>
          {index > 0 && " "}
          <span
            data-start={start}
            className={cn(
              "cursor-pointer rounded-[0.3rem] transition-colors duration-100",
              mine ? "hover:bg-white/20" : "hover:bg-primary-soft",
              index === speaking && (mine ? "bg-white/30" : "bg-primary-soft text-primary-soft-fg"),
            )}
          >
            {word}
          </span>
        </Fragment>
      ))}
    </p>
  );
}
