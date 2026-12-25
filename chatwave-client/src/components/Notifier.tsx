import { useEffect, useRef } from "react";
import { WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useConversations } from "../hooks/useConversations";
import { useOnline } from "../hooks/useOnline";
import { chime } from "../lib/calls/ringtone";
import { isMuted } from "../lib/chatList";
import { dismiss, notify } from "../lib/notifications";
import { snippetText } from "../lib/snippet";
import { selectCan, useAuthStore } from "../stores/authStore";
import { useCallStore } from "../stores/callStore";
import { useUIStore } from "../stores/uiStore";

const isLooking = () => document.visibilityState === "visible" && document.hasFocus();

/**
 * Tells you about new messages and calls while you're elsewhere: a notification, a short
 * sound and a number on the app's icon. Muted and archived chats stay quiet.
 */
export function Notifier() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const online = useOnline();
  const { data: conversations } = useConversations();
  const meId = useAuthStore((s) => s.user?.id);
  const allowed = useAuthStore(selectCan("notifications.desktop"));
  const call = useCallStore((s) => (s.phase === "incoming" ? s.call : null));
  const openChat = Number(/^\/chat\/(\d+)/.exec(pathname)?.[1] ?? 0);

  // The newest message known in each chat. The first list is only what there was already.
  const known = useRef<Map<number, number> | null>(null);
  useEffect(() => {
    if (!conversations) return;
    const before = known.current;
    known.current = new Map(conversations.map((chat) => [chat.id, Math.max(chat.last_message?.id ?? 0, before?.get(chat.id) ?? 0)]));
    if (!before || !allowed) return;

    const { notificationSound, notificationPreview } = useUIStore.getState();
    let heard = false;
    for (const chat of conversations) {
      const message = chat.last_message;
      if (!message || message.id <= (before.get(chat.id) ?? 0)) continue;
      if (message.sender.id === meId || message.type === "system" || chat.unread_count === 0 || isMuted(chat) || chat.archived_at) continue;
      const looking = isLooking();
      if (looking && chat.id === openChat) continue;
      heard = true;
      if (looking) continue;
      const text = notificationPreview ? snippetText(message, meId, t) : t("notifications.newMessage");
      void notify({
        title: chat.name ?? message.sender.name,
        body: chat.type === "group" ? `${message.sender.name}: ${text}` : text,
        icon: chat.avatar,
        tag: `chat-${chat.id}`,
        path: `/chat/${chat.id}`,
      }).catch(() => {});
    }
    if (heard && notificationSound) chime();
  }, [conversations, allowed, meId, openChat, t]);

  // Someone calling.
  const callId = call?.id;
  const callText = call && t(call.kind === "video" ? "calls.incomingVideo" : "calls.incomingVoice");
  const callerName = call?.person.name;
  const callerPhoto = call?.person.avatar;
  useEffect(() => {
    if (!callId || !callText || !callerName || !allowed || isLooking()) return;
    void notify({ title: callerName, body: callText, icon: callerPhoto, tag: "call", path: "", sticky: true }).catch(() => {});
    return () => void dismiss("call");
  }, [callId, callText, callerName, callerPhoto, allowed]);

  // Opening the chat takes its notification away.
  useEffect(() => {
    if (openChat) void dismiss(`chat-${openChat}`);
  }, [openChat]);

  // Selecting a notification opens its chat. (An empty path is a call: it's shown everywhere.)
  useEffect(() => {
    const open = (path: unknown) => typeof path === "string" && path.startsWith("/chat") && navigate(path);
    const fromWorker = (event: MessageEvent) => event.data?.type === "open" && open(event.data.path);
    const fromPage = (event: Event) => open((event as CustomEvent).detail);
    navigator.serviceWorker?.addEventListener("message", fromWorker);
    window.addEventListener("chatwave:open", fromPage);
    return () => {
      navigator.serviceWorker?.removeEventListener("message", fromWorker);
      window.removeEventListener("chatwave:open", fromPage);
    };
  }, [navigate]);

  // The number on an installed app's icon.
  const unread = (conversations ?? []).filter((chat) => chat.unread_count > 0 && !isMuted(chat) && !chat.archived_at).length;
  useEffect(() => {
    if (!("setAppBadge" in navigator)) return;
    void (unread > 0 ? navigator.setAppBadge(unread) : navigator.clearAppBadge()).catch(() => {});
  }, [unread]);

  if (online) return null;
  return (
    <p role="status" className="fixed inset-x-0 top-3 z-50 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] animate-pop items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-surface shadow-pop">
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      {t("notifications.offline")}
    </p>
  );
}
