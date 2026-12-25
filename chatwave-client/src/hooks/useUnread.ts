import { useEffect } from "react";
import { isMuted } from "../lib/chatList";
import { formatNumber } from "../lib/utils";
import { useConversations } from "./useConversations";

/**
 * Unread messages in other conversations (not muted or archived ones): shown on the rail,
 * and as "(3) ChatWave" in the tab title.
 */
export function useUnread(activeId: number | null = null): number {
  const { data: conversations } = useConversations();
  const unread = conversations?.reduce((sum, c) => sum + (c.id === activeId || c.archived_at || isMuted(c) ? 0 : c.unread_count), 0) ?? 0;

  useEffect(() => {
    document.title = unread > 0 ? `(${formatNumber(unread)}) ChatWave` : "ChatWave";
    return () => {
      document.title = "ChatWave";
    };
  }, [unread]);

  return unread;
}
