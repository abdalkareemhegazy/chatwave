import { useState } from "react";
import { FolderOpen, Images, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSharedMedia } from "../../../hooks/useMedia";
import type { SharedKind } from "../../../api/media";
import { getErrorMessage } from "../../../lib/errors";
import { cn, formatDayLabel } from "../../../lib/utils";
import type { Message } from "../../../types/message";
import { Button } from "../../ui/Button";
import { Skeleton } from "../../ui/Skeleton";
import { FileRow } from "./FileRow";
import { Tile } from "./MediaGrid";
import { visualMedia } from "./viewerItems";

const TABS = [
  { kind: "media", label: "chat.media.tabMedia" },
  { kind: "files", label: "chat.media.tabFiles" },
] as const satisfies { kind: SharedKind; label: string }[];

/** Everything shared in a chat: photos and videos, and files. */
export function SharedMedia({
  conversationId,
  onOpenMedia,
}: {
  conversationId: number;
  /** Opens one on the whole screen, with the others to page through (oldest first). */
  onOpenMedia: (mediaId: number, messages: Message[]) => void;
}) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<SharedKind>("media");
  const shared = useSharedMedia(conversationId, kind);
  const messages = shared.data?.pages.flatMap((page) => page.messages) ?? [];

  return (
    <section className="card p-3" aria-label={t("chat.media.shared")}>
      <div role="tablist" className="mb-3 flex gap-1 rounded-2xl bg-fg/5 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            aria-selected={kind === tab.kind}
            onClick={() => setKind(tab.kind)}
            className={cn(
              "flex-1 rounded-xl px-3 py-1.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              kind === tab.kind ? "bg-surface text-fg shadow-soft" : "text-fg-muted hover:text-fg",
            )}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      {shared.isPending ? (
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      ) : shared.isError ? (
        <p className="p-3 text-sm text-fg-muted">{getErrorMessage(shared.error)}</p>
      ) : messages.length === 0 ? (
        <Nothing icon={kind === "media" ? Images : FolderOpen} text={t(kind === "media" ? "chat.media.noMedia" : "chat.media.noFiles")} />
      ) : kind === "media" ? (
        <ul className="grid grid-cols-3 gap-1.5">
          {messages.flatMap((message) =>
            visualMedia(message).map((media) => (
              <li key={media.id} className="aspect-square overflow-hidden rounded-xl">
                <Tile media={media} onOpen={() => onOpenMedia(media.id, [...messages].reverse())} />
              </li>
            )),
          )}
        </ul>
      ) : (
        <ul className="space-y-1.5">
          {messages.flatMap((message) =>
            (message.media ?? [])
              .filter((media) => media.kind === "file")
              .map((media) => (
                <li key={media.id}>
                  <FileRow media={media} />
                  <p className="mt-0.5 px-3 text-xs text-fg-subtle">{formatDayLabel(message.created_at)}</p>
                </li>
              )),
          )}
        </ul>
      )}

      {shared.hasNextPage && (
        <Button variant="secondary" size="sm" className="mt-3 w-full" loading={shared.isFetchingNextPage} onClick={() => void shared.fetchNextPage()}>
          {t("chat.search.more")}
        </Button>
      )}
    </section>
  );
}

function Nothing({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <p className="flex flex-col items-center gap-2 px-3 py-6 text-center text-sm text-fg-subtle">
      <Icon className="size-6" aria-hidden="true" />
      {text}
    </p>
  );
}
