import { useEffect, type ReactNode } from "react";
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
import { useCallStatus } from "./useCallStatus";
import { VideoView } from "./VideoView";

const minimize = () => useCallStore.setState({ minimized: true });

/** The call on the whole screen: the other person, yourself in the corner, and the controls. */
export function CallScreen() {
  const { t } = useTranslation();
  const { explain } = useCall();
  const { call, phase, mine, theirs, localStream, remoteStream, captions } = useCallStore();
  const permissions = useAuthStore((s) => s.user?.permissions);
  const status = useCallStatus();
  const text = useCaptions(remoteStream, captions && phase === "connected");
  const canShare = typeof navigator.mediaDevices?.getDisplayMedia === "function";

  useEffect(() => {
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
  // Cancelling the choice of a screen isn't a problem to report.
  const attempt = (work: Promise<void>) => work.catch((error: unknown) => !(error instanceof DOMException && error.name === "NotAllowedError" && canShare) && explain(error));
  const allowed = (permission: "calls.video" | "calls.screen" | "voice.transcribe", run: () => void) => () =>
    permissions?.includes(permission) ? run() : toast(t("calls.notAllowedHere"), { id: "call" });

  return (
    <div role="dialog" aria-modal="true" aria-label={t("calls.with", { name: call.person.name })} className="fixed inset-0 z-[60] flex animate-fade-in flex-col bg-neutral-950 text-white">
      {picture ? (
        <VideoView stream={remoteStream} contain={theirs.screen} className="absolute inset-0 size-full" />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(60rem_40rem_at_50%_35%,rgb(106_68_245/0.38),transparent)] px-6 pb-24 text-center">
          <Avatar name={call.person.name} src={call.person.avatar} size="2xl" className={cn("rounded-full ring-8 ring-white/10", phase === "calling" && "animate-pulse")} />
          <p dir="auto" className="mt-7 max-w-full truncate font-display text-3xl font-extrabold tracking-[-0.03em]">
            {call.person.name}
          </p>
          <p className="mt-2 text-base font-medium text-white/75 tabular-nums" role="status">
            {status}
          </p>
        </div>
      )}

      <header className="relative flex items-center gap-3 p-4">
        {picture && (
          <div className="flex min-w-0 items-center gap-3 rounded-full bg-black/45 py-1.5 ps-1.5 pe-4 backdrop-blur-md">
            <Avatar name={call.person.name} src={call.person.avatar} size="sm" />
            <p className="min-w-0 text-sm font-bold">
              <bdi className="truncate">{call.person.name}</bdi>
              <span className="ms-2 font-medium text-white/75 tabular-nums">{status}</span>
            </p>
          </div>
        )}
        {live && !theirs.mic && (
          <p className="flex items-center gap-2 rounded-full bg-black/45 px-3.5 py-2 text-sm font-medium backdrop-blur-md">
            <MicOff className="size-4" aria-hidden="true" />
            {t("calls.theyMuted")}
          </p>
        )}
        <Control icon={Minimize2} label={t("calls.minimize")} onClick={minimize} className="ms-auto size-11" />
      </header>

      {localStream && live && (
        <div className="absolute end-4 top-20 w-28 overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/20 sm:w-52">
          <VideoView stream={localStream} mirrored={!mine.screen} contain={mine.screen} className="aspect-[3/4] w-full sm:aspect-video" />
        </div>
      )}

      <div className="relative mt-auto flex flex-col items-center gap-4 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {captions && live && <CaptionBox captions={text} />}
        {live && (
          <div className="flex max-w-full items-center gap-2 rounded-full bg-black/50 p-2 ring-1 ring-white/12 backdrop-blur-xl sm:gap-3">
            <Control icon={mine.mic ? Mic : MicOff} label={t(mine.mic ? "calls.mute" : "calls.unmute")} off={!mine.mic} onClick={toggleMic} />
            <Control icon={mine.camera ? Video : VideoOff} label={t(mine.camera ? "calls.cameraOff" : "calls.cameraOn")} on={mine.camera} onClick={allowed("calls.video", () => void attempt(toggleCamera()))} />
            {canShare && (
              <Control
                icon={mine.screen ? MonitorX : MonitorUp}
                label={t(mine.screen ? "calls.stopSharing" : "calls.share")}
                on={mine.screen}
                onClick={allowed("calls.screen", () => void attempt(toggleScreen()))}
              />
            )}
            <Control
              icon={captions ? CaptionsOff : Captions}
              label={t(captions ? "calls.captionsOff" : "calls.captionsOn")}
              on={captions}
              onClick={allowed("voice.transcribe", () => useCallStore.setState({ captions: !captions }))}
            />
            <Control icon={PhoneOff} label={t("calls.end")} onClick={hangUp} className="w-16 bg-red-600 hover:bg-red-500" />
          </div>
        )}
      </div>
    </div>
  );
}

function CaptionBox({ captions: { lines, current, download, failed } }: { captions: ReturnType<typeof useCaptions> }) {
  const { t } = useTranslation();
  let content: ReactNode = <span className="text-white/60">{t("calls.captionsWaiting")}</span>;
  if (failed) content = t("chat.dictation.engineFailed");
  else if (download !== null) content = t("chat.voice.gettingReady", { percent: Math.round(download * 100) });
  else if (lines.length > 0 || current)
    content = (
      <>
        {lines.map((line, index) => (
          <span key={index} dir="auto" className="block text-white/75">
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
    <div aria-live="polite" className="max-w-2xl rounded-2xl bg-black/70 px-5 py-3 text-center text-lg leading-snug font-medium backdrop-blur-md">
      {content}
    </div>
  );
}

function Control({ icon: Icon, label, onClick, on = false, off = false, className }: { icon: LucideIcon; label: string; onClick: () => void; on?: boolean; off?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-12 shrink-0 place-items-center rounded-full outline-none transition-[background-color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-white active:scale-90",
        on || off ? "bg-white text-neutral-900 hover:bg-white/85" : "bg-white/14 hover:bg-white/24",
        className,
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
