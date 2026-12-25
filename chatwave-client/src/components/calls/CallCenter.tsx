import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Maximize2, Phone, PhoneOff, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCall } from "../../hooks/useCall";
import { conversationKeys } from "../../hooks/useConversations";
import { checkCalls, hangUp } from "../../lib/calls/call";
import { ring } from "../../lib/calls/ringtone";
import { isMuted } from "../../lib/chatList";
import { useCallStore } from "../../stores/callStore";
import { useRealtimeStore } from "../../stores/realtimeStore";
import type { Conversation } from "../../types/conversation";
import { Avatar } from "../ui/Avatar";
import { CallScreen } from "./CallScreen";
import { roundCallButton } from "./styles";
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
  if (!call) return null;
  const video = call.kind === "video";

  return (
    <div
      role="alertdialog"
      aria-label={t(video ? "calls.incomingVideo" : "calls.incomingVoice")}
      className="fixed inset-x-3 top-3 z-[70] mx-auto flex max-w-md animate-pop items-center gap-3.5 rounded-[1.75rem] bg-surface p-3.5 shadow-pop ring-1 ring-line"
    >
      <Avatar name={call.person.name} src={call.person.avatar} size="lg" />
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-start font-display text-base font-bold">
          {call.person.name}
        </p>
        <p className="text-sm text-fg-muted">{t(video ? "calls.incomingVideo" : "calls.incomingVoice")}</p>
      </div>
      <button type="button" onClick={hangUp} aria-label={t("calls.decline")} title={t("calls.decline")} className={roundCallButton("danger")}>
        <PhoneOff className="size-5" aria-hidden="true" />
      </button>
      {video && (
        <button type="button" onClick={() => accept(false)} aria-label={t("calls.acceptVoice")} title={t("calls.acceptVoice")} className={roundCallButton("quiet")}>
          <Phone className="size-5" aria-hidden="true" />
        </button>
      )}
      <button type="button" autoFocus onClick={() => accept(video)} aria-label={t("calls.accept")} title={t("calls.accept")} className={roundCallButton("accept")}>
        {video ? <Video className="size-5" aria-hidden="true" /> : <Phone className="size-5" aria-hidden="true" />}
      </button>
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

  return (
    <div role="region" aria-label={t("calls.title")} className="fixed end-4 bottom-24 z-[60] w-64 animate-pop overflow-hidden rounded-3xl bg-neutral-900 text-white shadow-2xl ring-1 ring-white/15">
      {picture && <VideoView stream={remoteStream} contain={theirs.screen} className="aspect-video w-full" />}
      <div className="flex items-center gap-2.5 p-2.5">
        {!picture && <Avatar name={call.person.name} src={call.person.avatar} size="md" />}
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate text-start text-sm font-bold">
            {call.person.name}
          </p>
          <p className="text-xs text-white/70 tabular-nums">{status}</p>
        </div>
        <button
          type="button"
          onClick={() => useCallStore.setState({ minimized: false })}
          aria-label={t("calls.expand")}
          title={t("calls.expand")}
          className="grid size-9 place-items-center rounded-full bg-white/12 outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
        >
          <Maximize2 className="size-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={hangUp} aria-label={t("calls.end")} title={t("calls.end")} className="grid size-9 place-items-center rounded-full bg-red-600 outline-none hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-white">
          <PhoneOff className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
