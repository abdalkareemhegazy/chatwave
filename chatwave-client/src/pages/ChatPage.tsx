import { useEffect, useState } from "react";
import { Navigate, useMatch } from "react-router-dom";
import { useConversations } from "../hooks/useConversations";
import { useRealtime } from "../hooks/useRealtime";
import { useSession } from "../hooks/useSession";
import { cn, formatNumber } from "../lib/utils";
import { isMuted } from "../lib/chatList";
import { useUIStore } from "../stores/uiStore";
import { ConversationView } from "../components/chat/ConversationView";
import { EmptyThread } from "../components/chat/EmptyThread";
import { NavRail } from "../components/chat/NavRail";
import { NewChatDialog } from "../components/chat/NewChatDialog";
import { StarredDialog } from "../components/chat/StarredDialog";
import { Sidebar } from "../components/chat/Sidebar";
import { SettingsNav } from "../components/settings/SettingsNav";
import { SettingsHome, SettingsPage } from "../components/settings/SettingsPage";
import { findSettingsCategory } from "../components/settings/settingsCategories";

/**
 * The signed-in app: glass panels floating over the aurora. A narrow rail, a list on the
 * start side and what's open from it.
 *   /chat/:id        the chat list and a conversation
 *   /chat/:id/info   the same, with the contact info panel open
 *   /settings/:id    the settings menu and one settings page
 * Phones show one panel at a time, edge to edge, and no rail.
 */
export default function ChatPage() {
  const conversationMatch = useMatch("/chat/:conversationId/*");
  const infoOpen = useMatch("/chat/:conversationId/info") !== null;
  const settingsMatch = useMatch("/settings/:section?");
  const sectionId = settingsMatch?.params.section;
  const category = findSettingsCategory(sectionId);

  const parsed = Number(conversationMatch?.params.conversationId);
  const activeId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  const onSettings = settingsMatch !== null;
  const showDetail = onSettings ? sectionId !== undefined : activeId !== null;

  const chatListHidden = useUIStore((s) => s.chatListHidden);
  const setChatListHidden = useUIStore((s) => s.setChatListHidden);
  const listHidden = activeId !== null && chatListHidden;
  const listClass = cn(
    "panel w-full overflow-hidden md:w-[18.5rem] md:rounded-panel lg:w-[21.5rem] xl:w-96",
    listHidden ? "hidden" : showDetail ? "hidden md:flex" : "flex",
  );

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [starredOpen, setStarredOpen] = useState(false);

  useSession();
  useRealtime();
  const unread = useUnread(activeId);

  // Closing the chat brings the list back for good, so the next chat opens beside it.
  useEffect(() => {
    if (activeId === null && chatListHidden) setChatListHidden(false);
  }, [activeId, chatListHidden, setChatListHidden]);

  // Ctrl/Cmd + K starts a new chat from anywhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setNewChatOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden md:gap-3 md:p-3">
      <NavRail active={onSettings ? "settings" : "chats"} unread={unread} onStarred={() => setStarredOpen(true)} className="hidden md:flex" />

      {onSettings ? (
        <SettingsNav className={listClass} />
      ) : (
        <Sidebar activeId={activeId} onNewChat={() => setNewChatOpen(true)} onStarred={() => setStarredOpen(true)} className={listClass} />
      )}

      <main className={cn("panel-dim min-w-0 flex-1 flex-col overflow-hidden md:rounded-panel", showDetail ? "flex" : "hidden md:flex")}>
        {onSettings ? (
          sectionId === undefined ? (
            <SettingsHome />
          ) : category ? (
            <SettingsPage key={category.id} category={category} />
          ) : (
            <Navigate to="/settings" replace />
          )
        ) : activeId ? (
          <ConversationView key={activeId} conversationId={activeId} infoOpen={infoOpen} />
        ) : (
          <EmptyThread onNewChat={() => setNewChatOpen(true)} />
        )}
      </main>

      <NewChatDialog open={newChatOpen} onOpenChange={setNewChatOpen} />
      <StarredDialog open={starredOpen} onOpenChange={setStarredOpen} />
    </div>
  );
}

/**
 * Unread messages in other conversations (not muted or archived ones): shown on the rail, and as "(3) ChatWave" in the
 * tab title.
 */
function useUnread(activeId: number | null): number {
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
