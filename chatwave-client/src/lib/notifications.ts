import { useUIStore } from "../stores/uiStore";

/**
 * Notifications from an open (or minimized) app. They're made on this device: nothing is
 * sent through another company's push service.
 */
export const canNotify = () => typeof window !== "undefined" && "Notification" in window && window.isSecureContext;

export type NotifyState = "on" | "off" | "blocked" | "unsupported";

export function notifyState(enabled: boolean): NotifyState {
  if (!canNotify()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return enabled && Notification.permission === "granted" ? "on" : "off";
}

interface Options {
  title: string;
  body: string;
  icon?: string | null;
  /** A newer one with the same tag replaces it. */
  tag: string;
  /** Where in the app selecting it goes. */
  path: string;
  /** Stays until answered (calls). */
  sticky?: boolean;
}

export async function notify({ title, body, icon, tag, path, sticky = false }: Options) {
  if (notifyState(useUIStore.getState().notifications) !== "on") return;
  const options = { body, tag, icon: icon ?? "/icons/icon-192.png", badge: "/icons/badge.png", requireInteraction: sticky, renotify: true, silent: true, data: { path } };
  // Phones only allow it through the service worker (see public/sw.js).
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  if (registration?.active) {
    await registration.showNotification(title, options);
    return;
  }
  const notification = new Notification(title, options);
  notification.onclick = () => {
    window.focus();
    window.dispatchEvent(new CustomEvent("chatwave:open", { detail: path }));
    notification.close();
  };
}

/** Takes one away, for example once its chat is open. */
export async function dismiss(tag: string) {
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  const shown = (await registration?.getNotifications({ tag })) ?? [];
  shown.forEach((notification) => notification.close());
}
