import { useEffect, useRef, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Captions, CaptionsOff, Mic, MicOff, Minimize2, MonitorUp, MonitorX, PhoneOff, Video, VideoOff, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCall } from "../../hooks/useCall";
import { useCaptions } from "../../hooks/useCaptions";
import { hangUp, toggleCamera, toggleMic, toggleScreen } from "../../lib/calls/call";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import { useCallStore } from "../../stores/callStore";
import { Avatar } from "../ui/Avatar";
import { OneLine } from "../ui/OneLine";
import { useCallStatus } from "./useCallStatus";
import { VideoView } from "./VideoView";

const minimize = () => useCallStore.setState({ minimized: true });

/** The call on the whole screen, always dark: the other person, yourself in the corner, and the controls. */
export function CallScreen() {
  const { t } = useTranslation();
  const { explain } = useCall();
  const { call, phase, mine, theirs, localStream, remoteStream, captions } = useCallStore();
  const permissions = useAuthStore((s) => s.user?.permissions);
  const status = useCallStatus();
  const text = useCaptions(remoteStream, captions && phase === "connected");
  const canShare = typeof navigator.mediaDevices?.getDisplayMedia === "function";
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    screen.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      minimize();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  if (!call) return null;
  const picture = theirs.camera || theirs.screen;
  const live = phase !== "ended";
  const self = live && localStream;
  // Cancelling the choice of a screen isn't a problem to report.
  const attempt = (work: Promise<void>) => work.catch((error: unknown) => !(error instanceof DOMException && error.name === "NotAllowedError" && canShare) && explain(error));
  const allowed = (permission: "calls.video" | "calls.screen" | "voice.transcribe", run: () => void) => () =>
    permissions?.includes(permission) ? run() : toast(t("calls.notAllowedHere"), { id: "call" });

  const muted = live && !theirs.mic && (
    <span className="inline-flex items-center gap-1.5">
      <MicOff className="size-4 shrink-0" aria-hidden="true" />
      {t("calls.theyMuted")}
    </span>
  );

  return (
    <div
      ref={screen}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={t("calls.with", { name: call.person.name })}
      className="dark fixed inset-0 z-[60] flex animate-fade-in flex-col bg-chat text-fg outline-none"
    >
      {picture ? (
        <VideoView stream={remoteStream} contain={theirs.screen} className="absolute inset-0 size-full" />
      ) : (
        <div className="absolute icon-pattern inset-0 flex flex-col items-center justify-center px-6 pb-24">
          <Avatar name={call.person.name} src={call.person.avatar} size="2xl" />
          <p className="mt-6 max-w-full text-2xl leading-snug font-semibold">
            <OneLine>{call.person.name}</OneLine>
          </p>
          <p className="mt-1.5 text-center text-base text-balance text-fg-muted tabular-nums" role="status">
            {status}
          </p>
          {muted && <p className="mt-3 text-sm text-fg-muted">{muted}</p>}
        </div>
      )}

      <header className={cn("relative flex items-center gap-2.5 p-3 sm:p-4", self && "pe-34 sm:pe-64")}>
        <Control icon={Minimize2} label={t("calls.minimize")} onClick={minimize} className="size-11" />
        {picture && (
          <div className="min-w-0 rounded-control bg-surface px-3.5 py-1.5 text-sm">
            <p className="font-semibold">
              <OneLine>{call.person.name}</OneLine>
            </p>
            <p className="flex flex-wrap gap-x-3 text-fg-muted tabular-nums">
              <span role="status">{status}</span>
              {muted}
            </p>
          </div>
        )}
      </header>

      {self && (
        <div className="absolute end-3 top-3 w-28 overflow-hidden rounded-card shadow-float sm:end-4 sm:top-4 sm:w-56">
          <VideoView stream={localStream} mirrored={!mine.screen} contain={mine.screen} className="aspect-[3/4] w-full sm:aspect-video" />
        </div>
      )}

      <div className="relative mt-auto flex flex-col items-center gap-4 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {captions && live && <CaptionBox captions={text} />}
        {live && (
          <div className="flex max-w-full items-center gap-2 rounded-full bg-surface p-2 sm:gap-3">
            <Control icon={mine.mic ? Mic : MicOff} label={t(mine.mic ? "calls.mute" : "calls.unmute")} lit={!mine.mic} onClick={toggleMic} />
            <Control icon={mine.camera ? Video : VideoOff} label={t(mine.camera ? "calls.cameraOff" : "calls.cameraOn")} lit={mine.camera} onClick={allowed("calls.video", () => void attempt(toggleCamera()))} />
            {canShare && (
              <Control
                icon={mine.screen ? MonitorX : MonitorUp}
                label={t(mine.screen ? "calls.stopSharing" : "calls.share")}
                lit={mine.screen}
                onClick={allowed("calls.screen", () => void attempt(toggleScreen()))}
              />
            )}
            <Control
              icon={captions ? CaptionsOff : Captions}
              label={t(captions ? "calls.captionsOff" : "calls.captionsOn")}
              lit={captions}
              onClick={allowed("voice.transcribe", () => useCallStore.setState({ captions: !captions }))}
            />
            <Control icon={PhoneOff} label={t("calls.end")} onClick={hangUp} className="w-16 bg-danger-solid text-white hover:bg-danger-solid/85" />
          </div>
        )}
      </div>
    </div>
  );
}

function CaptionBox({ captions: { lines, current, download, failed } }: { captions: ReturnType<typeof useCaptions> }) {
  const { t } = useTranslation();
  let content: ReactNode = <span className="text-fg-muted">{t("calls.captionsWaiting")}</span>;
  if (failed) content = t("chat.dictation.engineFailed");
  else if (download !== null) content = t("chat.voice.gettingReady", { percent: Math.round(download * 100) });
  else if (lines.length > 0 || current)
    content = (
      <>
        {lines.map((line, index) => (
          <span key={index} dir="auto" className="block text-fg-muted">
            {line}
          </span>
        ))}
        {current && (
          <span dir="auto" className="block">
            {current}
          </span>
        )}
      </>
    );
  return (
    <div aria-live="polite" className="max-w-2xl rounded-card bg-surface px-5 py-3 text-center text-lg leading-snug font-medium">
      {content}
    </div>
  );
}

/** A round button. "Lit" stands out: something is on, or your microphone is off. */
function Control({ icon: Icon, label, onClick, lit = false, className }: { icon: LucideIcon; label: string; onClick: () => void; lit?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-12 shrink-0 place-items-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-fg",
        lit ? "bg-fg text-canvas hover:bg-fg/85" : "bg-surface-3 hover:bg-line-strong",
        className,
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
