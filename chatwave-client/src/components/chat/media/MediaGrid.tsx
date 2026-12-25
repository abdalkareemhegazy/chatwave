import type { ReactNode } from "react";
import { ImageOff, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useThumbnail } from "../../../hooks/useMedia";
import type { Attachment } from "../../../lib/attachments";
import { cn, formatNumber } from "../../../lib/utils";
import { formatDuration } from "../../../lib/voice/waveform";
import type { MessageMedia } from "../../../types/message";
import { BlobImage } from "./BlobImage";

/** Tiles shown before "+3". */
const MAX_TILES = 4;

/** Very tall or wide pictures are cropped to this in the chat; the viewer shows all of them. */
const ratioOf = (width: number | null, height: number | null) => (width && height ? Math.min(1.9, Math.max(0.72, width / height)) : 4 / 3);

/** The photos and videos of a message: one large, or a tidy grid. */
export function MediaGrid({ media, onOpen }: { media: MessageMedia[]; onOpen: (mediaId: number) => void }) {
  return (
    <Tiles items={media}>
      {(item, more) => <Tile key={item.id} media={item} more={more} onOpen={() => onOpen(item.id)} />}
    </Tiles>
  );
}

/** The same, for a message still being sent. */
export function PendingMediaGrid({ attachments }: { attachments: Attachment[] }) {
  return (
    <Tiles items={attachments}>
      {(item, more) => (
        <div key={item.id} className="relative size-full overflow-hidden bg-black/20">
          {item.thumbnail && <BlobImage blob={item.thumbnail} alt="" className="size-full object-cover" />}
          <Overlay video={item.kind === "video"} durationMs={item.durationMs} more={more} />
        </div>
      )}
    </Tiles>
  );
}

function Tiles<T extends { id: number | string; width: number | null; height: number | null }>({
  items,
  children,
}: {
  items: T[];
  children: (item: T, more: number) => ReactNode;
}) {
  if (items.length === 1) {
    const ratio = ratioOf(items[0].width, items[0].height);
    return (
      <div className="w-[min(20rem,68vw)] max-w-full overflow-hidden rounded-[1.125rem]" style={{ aspectRatio: ratio }}>
        {children(items[0], 0)}
      </div>
    );
  }
  const shown = items.slice(0, MAX_TILES);
  return (
    <div className="grid w-[min(20rem,68vw)] max-w-full grid-cols-2 gap-1 overflow-hidden rounded-[1.125rem]">
      {shown.map((item, index) => (
        <div key={item.id} className={cn("min-w-0", items.length === 3 && index === 0 ? "col-span-2 aspect-[2/1]" : "aspect-square")}>
          {children(item, index === MAX_TILES - 1 ? items.length - MAX_TILES : 0)}
        </div>
      ))}
    </div>
  );
}

export function Tile({ media, more = 0, onOpen }: { media: MessageMedia; more?: number; onOpen: () => void }) {
  const { t } = useTranslation();
  const { data, isError } = useThumbnail(media);
  const label =
    more > 0 ? t("chat.media.openMore", { count: more }) : t(media.kind === "video" ? "chat.media.openVideo" : "chat.media.openPhoto");
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className="group/tile relative block size-full overflow-hidden bg-fg/10 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {data ? (
        <BlobImage blob={data} alt="" className="size-full animate-fade-in object-cover transition-transform duration-500 group-hover/tile:scale-[1.03]" />
      ) : isError ? (
        <ImageOff className="absolute inset-0 m-auto size-6 opacity-60" aria-hidden="true" />
      ) : (
        (media.kind === "image" || media.has_thumbnail) && <span className="absolute inset-0 animate-pulse bg-fg/8" />
      )}
      <Overlay video={media.kind === "video"} durationMs={media.duration_ms} more={more} />
    </button>
  );
}

function Overlay({ video, durationMs, more }: { video: boolean; durationMs: number | null; more: number }) {
  if (more > 0) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-black/55 font-display text-2xl font-extrabold text-white" dir="ltr">
        +{formatNumber(more)}
      </span>
    );
  }
  if (!video) return null;
  return (
    <>
      <span className="absolute inset-0 m-auto grid size-11 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/25" aria-hidden="true">
        <Play className="ms-0.5 size-5 fill-current rtl:ms-0 rtl:-me-0.5" />
      </span>
      {durationMs !== null && (
        <span dir="ltr" className="absolute start-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[0.6875rem] font-bold text-white tabular-nums">
          {formatDuration(durationMs)}
        </span>
      )}
    </>
  );
}
