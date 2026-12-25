import { useMemo, useState } from "react";
import { Archive, ArrowLeft, MessageSquarePlus, PanelLeftClose, RefreshCw, SearchX, SquarePen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useConversations } from "../../hooks/useConversations";
import { sortChats } from "../../lib/chatList";
import { cn, formatNumber, shortcutLabel } from "../../lib/utils";
import { useUIStore } from "../../stores/uiStore";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { Logo } from "../ui/Logo";
import { SearchInput } from "../ui/SearchInput";
import { Skeleton } from "../ui/Skeleton";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { ConversationItem } from "./ConversationItem";
import { MessageResults } from "./MessageResults";
import { UserMenu } from "./UserMenu";

interface SidebarProps {
  activeId: number | null;
  onNewChat: () => void;
  onStarred: () => void;
  className?: string;
}

export function Sidebar({ activeId, onNewChat, onStarred, className }: SidebarProps) {
  const { t } = useTranslation();
  const { data: conversations, isPending, isError, refetch, isRefetching } = useConversations();
  const setChatListHidden = useUIStore((s) => s.setChatListHidden);
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const canSearch = useAuthStore(selectCan("messages.search"));
  const searchingMessages = canSearch && search.trim().length >= 2;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = sortChats(conversations ?? []);
    // Searching looks through archived chats too.
    return term ? list.filter((c) => (c.name ?? "").toLowerCase().includes(term)) : list.filter((c) => Boolean(c.archived_at) === archived);
  }, [conversations, search, archived]);
  const archivedCount = conversations?.filter((c) => c.archived_at).length ?? 0;
  // The last one was taken out of the archive.
  if (archived && conversations && archivedCount === 0) setArchived(false);

  const newChatLabel = t("chat.list.newChat", { shortcut: shortcutLabel("K") });

  return (
    <aside aria-label={t("chat.list.label")} className={cn("min-h-0 flex-col", className)}>
      <div className="flex h-[4.5rem] shrink-0 items-center justify-between gap-2 ps-5 pe-4">
        {/* Phones have no rail, so the logo and the account menu live here. */}
        <Logo className="md:hidden" />
        <h2 className="hidden font-display text-[1.625rem] font-extrabold tracking-[-0.035em] text-fg md:block">{t("chat.list.nav")}</h2>
        <div className="flex items-center gap-1.5">
          {/* Hiding the list only makes sense while a chat is open next to it. */}
          {activeId !== null && (
            <IconButton
              icon={PanelLeftClose}
              label={t("chat.list.hide")}
              className="hidden md:inline-grid rtl:[&_svg]:-scale-x-100"
              onClick={() => setChatListHidden(true)}
            />
          )}
          <span className="flex md:hidden">
            <UserMenu onStarred={onStarred} />
          </span>
          <button
            type="button"
            onClick={onNewChat}
            aria-label={newChatLabel}
            title={newChatLabel}
            className="bg-action grid size-10 shrink-0 place-items-center rounded-full text-white shadow-glow transition-[box-shadow,transform,filter] duration-200 outline-none hover:-translate-y-px hover:shadow-glow-lg hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:translate-y-0 active:scale-95"
          >
            <SquarePen className="size-[1.125rem]" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="px-4 pb-3">
        <SearchInput value={search} onChange={setSearch} label={canSearch ? t("chat.search.label") : t("chat.list.search")} />
        {!canSearch && search && <p className="mt-2 px-3 text-xs text-fg-subtle">{t("chat.search.notAllowed")}</p>}
      </div>

      <nav aria-label={t("chat.list.nav")} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        {!search && archivedCount > 0 && (
          <button
            type="button"
            onClick={() => setArchived(!archived)}
            className="mb-1 flex w-full items-center gap-3 rounded-[1.25rem] px-4 py-2.5 text-start text-sm font-semibold text-fg-muted outline-none transition-colors hover:bg-fg/5 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
          >
            {archived ? <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" /> : <Archive className="size-4" aria-hidden="true" />}
            <span className="flex-1">{t(archived ? "chat.organize.backToChats" : "chat.organize.archived")}</span>
            {!archived && <span className="text-xs text-fg-subtle">{formatNumber(archivedCount)}</span>}
          </button>
        )}
        {isPending ? (
          <ListSkeleton />
        ) : isError && !conversations ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm text-fg-muted">{t("chat.list.loadFailed")}</p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => void refetch()} loading={isRefetching}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {t("common.retry")}
            </Button>
          </div>
        ) : filtered.length > 0 || searchingMessages || (archivedCount > 0 && !search) ? (
          <>
            {searchingMessages && filtered.length > 0 && <h3 className="px-3 pt-1 pb-1.5 text-xs font-bold text-fg-subtle">{t("chat.search.chats")}</h3>}
            <ul className="space-y-1">
              {filtered.map((conversation) => (
                <ConversationItem key={conversation.id} conversation={conversation} active={conversation.id === activeId} />
              ))}
            </ul>
            {searchingMessages && <MessageResults search={search.trim()} conversations={conversations ?? []} />}
          </>
        ) : search ? (
          <div className="flex animate-fade-in flex-col items-center px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-fg/5 text-fg-subtle">
              <SearchX className="size-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm font-semibold">{t("chat.list.noMatch", { query: search.trim() })}</p>
            <button type="button" onClick={onNewChat} className="mt-1.5 rounded-sm text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {t("chat.list.startInstead")}
            </button>
          </div>
        ) : (
          <div className="stagger-rise flex flex-col items-center px-6 py-14 text-center">
            <span className="bg-action grid size-14 place-items-center rounded-2xl text-white shadow-glow">
              <MessageSquarePlus className="size-7" aria-hidden="true" />
            </span>
            <p className="mt-5 font-display text-lg font-extrabold tracking-tight">{t("chat.list.emptyTitle")}</p>
            <p className="mt-1.5 text-sm text-fg-muted">{t("chat.list.emptyBody")}</p>
            <div>
              <Button size="sm" variant="secondary" className="mt-5" onClick={onNewChat}>
                <SquarePen className="size-3.5" aria-hidden="true" />
                {t("chat.list.startChat")}
              </Button>
            </div>
          </div>
        )}
      </nav>
    </aside>
  );
}

function ListSkeleton() {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("chat.list.loading")} className="space-y-1">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-3 py-2.5">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </li>
      ))}
    </ul>
  );
}
