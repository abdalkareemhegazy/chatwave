import { useState } from "react";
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
    <section aria-label={t("chat.media.shared")} className="px-6 pt-2 pb-5">
      <div role="tablist" className="mb-4 flex border-b border-line">
        {TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            aria-selected={kind === tab.kind}
            onClick={() => setKind(tab.kind)}
            className={cn(
              "-mb-px h-11 flex-1 border-b-2 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              kind === tab.kind ? "border-primary text-primary" : "border-transparent text-fg-muted hover:text-fg",
            )}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      {shared.isPending ? (
        <div className="grid grid-cols-3 gap-1">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      ) : shared.isError ? (
        <p className="py-3 text-[0.9375rem] text-fg-muted">{getErrorMessage(shared.error)}</p>
      ) : messages.length === 0 ? (
        <p className="py-5 text-center text-[0.9375rem] text-fg-subtle">{t(kind === "media" ? "chat.media.noMedia" : "chat.media.noFiles")}</p>
      ) : kind === "media" ? (
        <ul className="grid grid-cols-3 gap-1">
          {messages.flatMap((message) =>
            visualMedia(message).map((media) => (
              <li key={media.id} className="aspect-square overflow-hidden rounded-md">
                <Tile media={media} onOpen={() => onOpenMedia(media.id, [...messages].reverse())} />
              </li>
            )),
          )}
        </ul>
      ) : (
        <ul className="space-y-2.5">
          {messages.flatMap((message) =>
            (message.media ?? [])
              .filter((media) => media.kind === "file")
              .map((media) => (
                <li key={media.id}>
                  <FileRow media={media} />
                  <p className="mt-1 px-2 text-xs text-fg-subtle">{formatDayLabel(message.created_at)}</p>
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
