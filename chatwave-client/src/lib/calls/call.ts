import { acceptCall, endCall, getCall, getCurrentCall, sendCallSignal, startCall, type Call, type CallKind, type CallMediaState, type CallSignal, type CallUpdate } from "../../api/calls";
import { useAuthStore } from "../../stores/authStore";
import { NO_CALL, useCallStore, type EndReason } from "../../stores/callStore";
import { useRealtimeStore } from "../../stores/realtimeStore";

/**
 * Runs the call on this screen. The API introduces the two apps (offer, answer, network
 * addresses); after that sound and picture go straight between the devices, encrypted.
 *
 * Both sides always have one sound and one picture line, whatever the call started as, so
 * turning on the camera or sharing the screen never needs a new introduction.
 */

/** This tab. A call belongs to the tab that started or answered it. */
const device = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Some networks allow no direct connection: say so instead of trying forever. */
const CONNECT_MS = 30_000;

interface Session {
  id: number;
  leaveUrl: string;
  side: Call["side"];
  pc: RTCPeerConnection;
  mic: MediaStreamTrack | null;
  camera: MediaStreamTrack | null;
  screen: MediaStreamTrack | null;
  /** The newest signal handled. */
  after: number;
  /** Things to do one after the other: in order going out, and in order coming in. */
  outgoing: Promise<unknown>;
  incoming: Promise<unknown>;
  timer: number;
  offered: boolean;
  /** Since when there's been no connection, once there should be one. */
  tryingSince: number | null;
}

let session: Session | null = null;
const { setState: set, getState: get } = useCallStore;

export const canCall = () => Boolean(navigator.mediaDevices?.getUserMedia) && typeof RTCPeerConnection !== "undefined";

/** What a picture needs; browsers get as close as they can. */
const CAMERA: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" };
const MICROPHONE: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

/** The microphone, and the camera when asked. No camera isn't a reason not to talk. */
async function openMedia(video: boolean): Promise<MediaStream> {
  if (video) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: MICROPHONE, video: CAMERA });
    } catch {
      // Perhaps there's no camera, or it's in use: try with sound alone.
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio: MICROPHONE });
}

const stopStream = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

function createSession({ call, ice_servers, leave_url }: CallUpdate, stream: MediaStream): Session {
  const pc = new RTCPeerConnection({ iceServers: ice_servers });
  const created: Session = {
    id: call.id,
    leaveUrl: leave_url,
    side: call.side,
    pc,
    mic: stream.getAudioTracks()[0] ?? null,
    camera: stream.getVideoTracks()[0] ?? null,
    screen: null,
    after: 0,
    outgoing: Promise.resolve(),
    incoming: Promise.resolve(),
    timer: 0,
    offered: false,
    tryingSince: null,
  };

  const remote = new MediaStream();
  pc.ontrack = ({ track }) => {
    remote.addTrack(track);
    set({ remoteStream: remote });
  };

  // Addresses come in bursts: send them together.
  let candidates: RTCIceCandidateInit[] = [];
  pc.onicecandidate = ({ candidate }) => {
    if (!candidate) return;
    if (candidates.length === 0) {
      window.setTimeout(() => {
        const batch = candidates;
        candidates = [];
        send(created, "candidates", { candidates: batch });
      }, 150);
    }
    candidates.push(candidate.toJSON());
  };

  pc.onconnectionstatechange = () => {
    if (session !== created) return;
    if (pc.connectionState === "connected") {
      created.tryingSince = null;
      set((state) => ({ phase: "connected", connectedAt: state.connectedAt ?? Date.now() }));
    } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
      if (get().connectedAt) set({ phase: "reconnecting" });
      // The caller looks for another way through; the other side answers.
      if (pc.connectionState === "failed" && created.side === "caller") void offer(created, true);
    }
  };

  set({
    call,
    mine: { mic: true, camera: created.camera !== null, screen: false },
    localStream: created.camera ? new MediaStream([created.camera]) : null,
  });
  return created;
}

function send(current: Session, type: CallSignal["type"], data: object) {
  current.outgoing = current.outgoing.then(() => (session === current ? sendCallSignal(current.id, device, type, data) : undefined)).catch(() => {});
}

const sendState = (current: Session) => send(current, "state", get().mine);

async function offer(current: Session, restart = false) {
  const { pc } = current;
  if (!current.offered) {
    current.offered = true;
    pc.addTransceiver(current.mic ?? "audio", { direction: "sendrecv" });
    pc.addTransceiver(current.camera ?? "video", { direction: "sendrecv" });
  }
  await pc.setLocalDescription(await pc.createOffer({ iceRestart: restart }));
  send(current, "offer", { sdp: pc.localDescription?.sdp });
}

async function handle(current: Session, signal: CallSignal) {
  const { pc } = current;
  switch (signal.type) {
    case "offer": {
      await pc.setRemoteDescription({ type: "offer", sdp: signal.data.sdp });
      const [sound, picture] = pc.getTransceivers();
      for (const line of [sound, picture]) line.direction = "sendrecv";
      await sound.sender.replaceTrack(current.mic);
      await picture.sender.replaceTrack(current.screen ?? current.camera);
      await pc.setLocalDescription(await pc.createAnswer());
      send(current, "answer", { sdp: pc.localDescription?.sdp });
      sendState(current);
      break;
    }
    case "answer":
      await pc.setRemoteDescription({ type: "answer", sdp: signal.data.sdp });
      sendState(current);
      break;
    case "candidates":
      for (const candidate of signal.data.candidates) await pc.addIceCandidate(candidate).catch(() => {});
      break;
    case "state":
      set({ theirs: signal.data });
  }
}

/** Asks how the call is doing and what the other app said. */
async function check(current: Session) {
  if (session !== current) return;
  window.clearTimeout(current.timer);
  try {
    const update = await getCall(current.id, device, current.after);
    if (session !== current) return;
    if (update.call.status === "ended") {
      const wasRinging = get().phase === "calling";
      finish(wasRinging ? "no-answer" : "ended");
      return;
    }
    set({ call: update.call });
    if (update.call.status === "ongoing" && get().phase !== "connected") {
      current.tryingSince ??= Date.now();
      if (Date.now() - current.tryingSince > CONNECT_MS) {
        void endCall(current.id).catch(() => {});
        finish(get().connectedAt ? "ended" : "failed");
        return;
      }
    }
    if (current.side === "caller" && update.call.status === "ongoing" && !current.offered) {
      set({ phase: "connecting" });
      await offer(current);
    }
    for (const signal of update.signals) {
      if (signal.id <= current.after) continue;
      current.after = signal.id;
      current.incoming = current.incoming
        .then(() => (session === current ? handle(current, signal) : undefined))
        .catch((error: unknown) => session === current && console.error("Call connection problem", error));
    }
  } catch {
    // Offline for a moment: the call itself may well go on. Try again.
  }
  if (session !== current) return;
  window.clearTimeout(current.timer);
  const settled = get().phase === "connected";
  current.timer = window.setTimeout(() => void check(current), settled ? 8000 : useRealtimeStore.getState().connected ? 3000 : 1000);
}

/** Closes everything and says how it ended for a moment. */
function finish(reason: EndReason) {
  const current = session;
  session = null;
  if (current) {
    window.clearTimeout(current.timer);
    current.pc.close();
    for (const track of [current.mic, current.camera, current.screen]) track?.stop();
  }
  const { call } = get();
  if (!call) return;
  set({ phase: "ended", endReason: reason, localStream: null, remoteStream: null, captions: false });
  window.setTimeout(() => {
    if (get().call?.id === call.id && get().phase === "ended") set(NO_CALL);
  }, 2200);
}

/** Calls the other person in a private chat. Throws when the microphone can't be used, or the API says no. */
export async function call(conversationId: number, kind: CallKind) {
  if (session || (get().call && get().phase !== "ended")) return;
  const stream = await openMedia(kind === "video");
  try {
    const update = await startCall(conversationId, kind, device);
    set({ ...NO_CALL, phase: "calling" });
    session = createSession(update, stream);
    void check(session);
  } catch (error) {
    stopStream(stream);
    throw error;
  }
}

/** Answers the call that's ringing. */
export async function answer(withCamera: boolean) {
  const { call, phase } = get();
  if (!call || phase !== "incoming") return;
  set({ phase: "connecting" });
  let stream: MediaStream | null = null;
  try {
    stream = await openMedia(withCamera);
    const update = await acceptCall(call.id, device);
    session = createSession(update, stream);
    void check(session);
  } catch (error) {
    if (stream) stopStream(stream);
    else void endCall(call.id).catch(() => {});
    set(NO_CALL);
    throw error;
  }
}

/** Hangs up, declines or stops calling. */
export function hangUp() {
  const { call } = get();
  if (!call) return;
  void endCall(call.id).catch(() => {});
  if (get().phase === "incoming") set(NO_CALL);
  else finish("ended");
}

export function toggleMic() {
  if (!session?.mic) return;
  session.mic.enabled = !session.mic.enabled;
  updateMine({ mic: session.mic.enabled });
}

export async function toggleCamera() {
  const current = session;
  if (!current) return;
  if (current.camera) {
    current.camera.stop();
    current.camera = null;
  } else {
    const track = (await navigator.mediaDevices.getUserMedia({ video: CAMERA })).getVideoTracks()[0];
    if (session !== current) {
      track.stop();
      return;
    }
    current.camera = track;
  }
  await showPicture(current);
}

export async function toggleScreen() {
  const current = session;
  if (!current) return;
  if (current.screen) {
    current.screen.stop();
    current.screen = null;
  } else {
    const track = (await navigator.mediaDevices.getDisplayMedia({ video: true })).getVideoTracks()[0];
    if (session !== current) {
      track.stop();
      return;
    }
    // Sharp text matters more than smooth movement.
    track.contentHint = "detail";
    // The browser's own "stop sharing" button.
    track.onended = () => {
      if (current.screen === track && session === current) void toggleScreen();
    };
    current.screen = track;
  }
  await showPicture(current);
}

/** Sends the screen or else the camera, and shows it in the corner. */
async function showPicture(current: Session) {
  const track = current.screen ?? current.camera;
  await current.pc.getTransceivers()[1]?.sender.replaceTrack(track);
  set({ localStream: track ? new MediaStream([track]) : null });
  updateMine({ camera: current.camera !== null, screen: current.screen !== null });
}

function updateMine(change: Partial<CallMediaState>) {
  set((state) => ({ mine: { ...state.mine, ...change } }));
  if (session && get().phase !== "calling") sendState(session);
}

/** Looks for news: about the call here, or whether someone is calling. */
export async function checkCalls() {
  if (session) return check(session);
  try {
    const { call: current } = await getCurrentCall();
    if (session) return;
    const ringing = current?.status === "ringing" && current.side === "callee" ? current : null;
    const { call, phase } = get();
    const isFree = !call || phase === "ended";
    // Also when they gave up and called again at once: that's another call.
    if (ringing && (isFree || (phase === "incoming" && call.id !== ringing.id))) set({ ...NO_CALL, call: ringing, phase: "incoming" });
    // Given up, or answered on another device.
    else if (!ringing && phase === "incoming") set(NO_CALL);
  } catch {
    // Checked again soon.
  }
}

// Closing the tab hangs up.
window.addEventListener("pagehide", () => {
  if (session) navigator.sendBeacon(session.leaveUrl);
});

// So does signing out.
useAuthStore.subscribe((state, previous) => {
  if (previous.token && !state.token) {
    finish("ended");
    set(NO_CALL);
  }
});
