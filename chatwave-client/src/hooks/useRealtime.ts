import { useCallback, useEffect, useRef } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { authorizeChannel, getRealtimeConfig, sendActivity, type Activity } from "../api/realtime";
import { checkCalls } from "../lib/calls/call";
import api from "../lib/axios";
import { refetchChanged } from "../lib/queryClient";
import { useAuthStore } from "../stores/authStore";
import { useRealtimeStore } from "../stores/realtimeStore";
import { conversationKeys } from "./useConversations";
import { messageKeys, refreshMessage } from "./useMessages";

/** What the API says over the socket (App\Events\Signal): only ids, so everything shown still comes from the API. */
interface Signals {
  message: { conversation_id: number; message_id: number; user_id: number; change: string };
  receipts: { conversation_id: number };
  conversation: { conversation_id: number };
  presence: { user_id: number };
  call: { call_id: number };
  scheduled: { conversation_id: number };
  activity: { conversation_id: number; user_id: number; name: string; activity: Activity };
}

/** Runs right away, then at most once per interval, always once more after the last call. */
function throttled(run: () => void, ms: number) {
  let timer: number | undefined;
  let again = false;
  const tick = () => {
    timer = undefined;
    if (again) {
      again = false;
      call();
    }
  };
  const call = () => {
    if (timer !== undefined) {
      again = true;
      return;
    }
    run();
    timer = window.setTimeout(tick, ms);
  };
  return call;
}

function createHandlers(queryClient: QueryClient) {
  const refreshList = throttled(() => refetchChanged(queryClient, { queryKey: conversationKeys.all }), 1000);
  const checkers = new Map<number, () => void>();
  const checkMessages = (conversationId: number) => {
    let check = checkers.get(conversationId);
    if (!check) {
      // Only the open conversation has this query running, so others cost nothing.
      check = throttled(() => refetchChanged(queryClient, { queryKey: messageKeys.poll(conversationId) }), 300);
      checkers.set(conversationId, check);
    }
    check();
  };

  return {
    message: (signal: Signals["message"]) => {
      if (signal.change === "created") {
        useRealtimeStore.getState().setActivity(signal.conversation_id, { userId: signal.user_id, name: "" }, "idle");
      } else {
        // It may be further back than the newest page, which is all a check looks at.
        void refreshMessage(queryClient, signal.conversation_id, signal.message_id, signal.change === "deleted");
      }
      if (signal.change === "pinned" || signal.change === "deleted" || signal.change === "edited") {
        void queryClient.invalidateQueries({ queryKey: ["pins", signal.conversation_id] });
      }
      if (signal.change === "starred" || signal.change === "deleted") void queryClient.invalidateQueries({ queryKey: ["starred"] });
      if (signal.change === "created" || signal.change === "deleted") {
        void queryClient.invalidateQueries({ queryKey: ["shared-media", signal.conversation_id] });
      }
      checkMessages(signal.conversation_id);
      refreshList();
    },
    receipts: (signal: Signals["receipts"]) => {
      checkMessages(signal.conversation_id);
      refreshList();
    },
    conversation: (signal: Signals["conversation"]) => {
      checkMessages(signal.conversation_id);
      refreshList();
      void queryClient.invalidateQueries({ queryKey: ["group", signal.conversation_id] });
    },
    presence: () => refreshList(),
    call: () => void checkCalls(),
    scheduled: (signal: Signals["scheduled"]) => void queryClient.invalidateQueries({ queryKey: ["scheduled", signal.conversation_id] }),
    activity: (signal: Signals["activity"]) =>
      useRealtimeStore.getState().setActivity(signal.conversation_id, { userId: signal.user_id, name: signal.name }, signal.activity),
  } satisfies { [K in keyof Signals]: (signal: Signals[K]) => void };
}

/** Where the page itself is, for when the real-time server is behind the same address (scripts/phone.ts). */
function pageAddress() {
  const { hostname, port, protocol } = window.location;
  const secure = protocol === "https:";
  return { host: hostname, port: Number(port) || (secure ? 443 : 80), secure };
}

/**
 * Connects to the real-time server while signed in, if there is one. New messages, ticks,
 * edits and so on then arrive the moment they happen. When the connection drops, the app
 * goes back to checking every few seconds until it returns.
 */
export function useRealtime() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!userId || !token) return;
    let stopped = false;
    let disconnect = () => {};

    const connect = async () => {
      const config = await getRealtimeConfig();
      if (stopped || !config.enabled || !config.key) return;
      const [{ default: Echo }, { default: Pusher }] = await Promise.all([import("laravel-echo"), import("pusher-js")]);
      if (stopped) return;

      const { host, port, secure } = import.meta.env.VITE_PHONE ? pageAddress() : config;
      const pusher = new Pusher(config.key, {
        cluster: "",
        wsHost: host || new URL(api.defaults.baseURL ?? "", window.location.href).hostname,
        wsPort: port,
        wssPort: port,
        forceTLS: secure,
        enabledTransports: ["ws", "wss"],
        disableStats: true,
        channelAuthorization: {
          transport: "ajax",
          endpoint: "",
          customHandler: ({ channelName, socketId }, callback) => {
            authorizeChannel(channelName, socketId).then(
              (data) => callback(null, data),
              (error: unknown) => callback(error instanceof Error ? error : new Error("Not allowed"), null),
            );
          },
        },
      });
      const echo = new Echo({ broadcaster: "reverb", key: config.key, client: pusher });
      const handlers = createHandlers(queryClient);
      const channel = echo.private(`user.${userId}`);
      for (const [name, handle] of Object.entries(handlers)) channel.listen(`.${name}`, handle);

      const { setConnected } = useRealtimeStore.getState();
      // Connected once the channel is joined; then catch up on what happened meanwhile.
      channel.subscribed(() => {
        setConnected(true);
        refetchChanged(queryClient, { queryKey: conversationKeys.all });
        refetchChanged(queryClient, { predicate: (query) => query.queryKey[0] === "messages" && query.queryKey[2] === "poll" });
      });
      pusher.connection.bind("state_change", ({ current }: { current: string }) => {
        if (current !== "connected") setConnected(false);
      });
      disconnect = () => {
        echo.disconnect();
        setConnected(false);
      };
    };

    // Not having it is fine: the app checks for changes itself.
    connect().catch(() => {});
    return () => {
      stopped = true;
      disconnect();
    };
  }, [userId, token, queryClient]);

  // Closing the app shows you as offline right away.
  useEffect(() => {
    if (!token) return;
    const leave = () => {
      void fetch(`${api.defaults.baseURL}/presence/leave`, {
        method: "POST",
        keepalive: true,
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      }).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [token]);
}

/** How often to say "still typing" while someone types. */
const REPEAT_MS = 3_000;

/** Tells the others in a conversation what you're doing (only while connected). */
export function useSendActivity(conversationId: number) {
  const last = useRef<{ activity: Activity; at: number }>({ activity: "idle", at: 0 });

  return useCallback(
    (activity: Activity) => {
      if (!useRealtimeStore.getState().connected) return;
      const now = Date.now();
      const same = last.current.activity === activity;
      if (same && (activity === "idle" || now - last.current.at < REPEAT_MS)) return;
      last.current = { activity, at: now };
      sendActivity(conversationId, activity).catch(() => {});
    },
    [conversationId],
  );
}
