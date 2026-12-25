import { useEffect, useState } from "react";
import { Navigate, useMatch } from "react-router-dom";
import { useRealtime } from "../hooks/useRealtime";
import { useSession } from "../hooks/useSession";
import { useUnread } from "../hooks/useUnread";
import { cn } from "../lib/utils";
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
 * The signed-in app: a narrow rail, a list on the start side and what's open from it, split
 * by hairlines.
 *   /chat/:id        the chat list and a conversation
 *   /chat/:id/info   the same, with the contact info panel open
 *   /settings/:id    the settings menu and one settings page
 * Phones show one column at a time, and no rail.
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
    "w-full border-line bg-surface md:w-[19rem] md:border-e lg:w-[22.5rem] xl:w-[25.5rem]",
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
    <div className="flex h-dvh overflow-hidden bg-surface">
      <NavRail active={onSettings ? "settings" : "chats"} unread={unread} onStarred={() => setStarredOpen(true)} className="hidden md:flex" />

      {onSettings ? (
        <SettingsNav className={listClass} />
      ) : (
        <Sidebar activeId={activeId} onNewChat={() => setNewChatOpen(true)} onStarred={() => setStarredOpen(true)} className={listClass} />
      )}

      <main className={cn("min-w-0 flex-1 flex-col overflow-hidden", showDetail ? "flex" : "hidden md:flex")}>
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
