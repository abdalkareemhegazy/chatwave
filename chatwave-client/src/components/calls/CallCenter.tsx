import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Maximize2, Phone, PhoneOff, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCall } from "../../hooks/useCall";
import { conversationKeys } from "../../hooks/useConversations";
import { checkCalls, hangUp } from "../../lib/calls/call";
import { ring } from "../../lib/calls/ringtone";
import { isMuted } from "../../lib/chatList";
import { cn } from "../../lib/utils";
import { useCallStore } from "../../stores/callStore";
import { useRealtimeStore } from "../../stores/realtimeStore";
import type { Conversation } from "../../types/conversation";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { OneLine } from "../ui/OneLine";
import { CallScreen } from "./CallScreen";
import { useCallStatus } from "./useCallStatus";
import { VideoView } from "./VideoView";

/** Without a real-time connection: how often to look for an incoming call. */
const POLL_MS = 5000;

/** Calls, over whatever page is open: someone calling, the call itself, or its small window. */
export function CallCenter() {
  const queryClient = useQueryClient();
  const call = useCallStore((s) => s.call);
  const phase = useCallStore((s) => s.phase);
  const minimized = useCallStore((s) => s.minimized);
  const remoteStream = useCallStore((s) => s.remoteStream);
  const connected = useRealtimeStore((s) => s.connected);
  const incoming = phase === "incoming";

  useEffect(() => {
    void checkCalls();
    // While it rings, also notice when they give up.
    const timer = window.setInterval(() => void checkCalls(), incoming ? 3000 : connected ? 60_000 : POLL_MS);
    return () => window.clearInterval(timer);
  }, [connected, incoming]);

  const conversationId = call?.conversation_id;
  const tone = incoming ? "incoming" : phase === "calling" ? "outgoing" : null;
  useEffect(() => {
    if (!tone) return;
    const chat = queryClient.getQueryData<Conversation[]>(conversationKeys.all)?.find((c) => c.id === conversationId);
    if (tone === "incoming" && chat && isMuted(chat)) return;
    return ring(tone);
  }, [tone, conversationId, queryClient]);

  if (!call) return null;
  return (
    <>
      {incoming ? <IncomingCall /> : minimized ? <SmallCall /> : <CallScreen />}
      {/* Always there, so the sound goes on when the call is made small. */}
      <Sound stream={remoteStream} />
    </>
  );
}

function Sound({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <audio ref={ref} autoPlay />;
}

function IncomingCall() {
  const { t } = useTranslation();
  const { accept } = useCall();
  const call = useCallStore((s) => s.call);
  const box = useRef<HTMLDivElement>(null);

  // Not while you're typing: the next space or Enter would answer.
  useEffect(() => {
    if (!document.activeElement?.matches("input, textarea")) box.current?.focus();
  }, []);

  if (!call) return null;
  const video = call.kind === "video";
  const kind = t(video ? "calls.incomingVideo" : "calls.incomingVoice");

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alertdialog"
      aria-label={kind}
      aria-live="assertive"
      className="fixed inset-x-3 top-3 z-[70] mx-auto max-w-sm animate-pop rounded-panel bg-surface p-4 shadow-float outline-none"
    >
      <div className="flex items-center gap-3.5">
        <Avatar name={call.person.name} src={call.person.avatar} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-snug font-semibold">
            <OneLine>{call.person.name}</OneLine>
          </p>
          <p className="text-sm text-fg-muted">{kind}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="danger" size="lg" onClick={hangUp}>
          <PhoneOff className="size-5" aria-hidden="true" />
          {t("calls.decline")}
        </Button>
        <Button size="lg" onClick={() => accept(video)}>
          {video ? <Video className="size-5" aria-hidden="true" /> : <Phone className="size-5" aria-hidden="true" />}
          {t("calls.accept")}
        </Button>
        {video && (
          <Button variant="ghost" onClick={() => accept(false)} className="col-span-2">
            {t("calls.acceptVoice")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** The call made small, so you can chat meanwhile. */
function SmallCall() {
  const { t } = useTranslation();
  const call = useCallStore((s) => s.call);
  const theirs = useCallStore((s) => s.theirs);
  const remoteStream = useCallStore((s) => s.remoteStream);
  const status = useCallStatus();
  if (!call) return null;
  const picture = theirs.camera || theirs.screen;
  const button = "grid size-11 shrink-0 place-items-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-fg";

  return (
    // Under the chat's header, away from the newest messages.
    <div role="region" aria-label={t("calls.title")} className="dark fixed end-4 top-32 z-[60] w-72 animate-pop overflow-hidden rounded-card bg-surface text-fg shadow-float">
      {picture && <VideoView stream={remoteStream} contain={theirs.screen} className="aspect-video w-full" />}
      <div className="flex items-center gap-2 p-2.5">
        {!picture && <Avatar name={call.person.name} src={call.person.avatar} size="md" />}
        <div className="min-w-0 flex-1 px-1">
          <p className="text-sm font-semibold">
            <OneLine>{call.person.name}</OneLine>
          </p>
          <p className="truncate text-[0.8125rem] text-fg-muted tabular-nums">{status}</p>
        </div>
        <button type="button" onClick={() => useCallStore.setState({ minimized: false })} aria-label={t("calls.expand")} title={t("calls.expand")} className={cn(button, "bg-surface-3 hover:bg-line-strong")}>
          <Maximize2 className="size-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={hangUp} aria-label={t("calls.end")} title={t("calls.end")} className={cn(button, "bg-danger-solid text-white hover:bg-danger-solid/85")}>
          <PhoneOff className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
