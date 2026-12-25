import { create } from "zustand";

/** Chrome and Edge offer to install the app with this event. */
interface InstallEvent extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallState {
  offer: InstallEvent | null;
  installed: boolean;
}

export const useInstallStore = create<InstallState>(() => ({
  offer: null,
  installed: typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches,
}));

export async function install() {
  const { offer } = useInstallStore.getState();
  if (!offer) return;
  const { outcome } = await offer.prompt();
  // An offer can be used once.
  useInstallStore.setState({ offer: null, installed: outcome === "accepted" });
}

/** Lets the app be installed and start without a connection. Only in the built app. */
export function setUpApp() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    useInstallStore.setState({ offer: event as InstallEvent });
  });
  window.addEventListener("appinstalled", () => useInstallStore.setState({ offer: null, installed: true }));

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
