import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { ChevronLeft, ChevronRight, Download, Loader2, MessageSquareText, X, ZoomIn, ZoomOut, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDownload, useMediaFile, useMediaLink, useThumbnail } from "../../../hooks/useMedia";
import { cn, formatDayLabel, formatNumber, formatTime } from "../../../lib/utils";
import { useAuthStore } from "../../../stores/authStore";
import type { Message, MessageMedia } from "../../../types/message";
import { BlobImage } from "./BlobImage";
import { visualMedia, type ViewerItem } from "./viewerItems";

const MAX_ZOOM = 5;
/** Dragging this far sideways goes to the next or previous one. */
const SWIPE_PX = 60;

/**
 * Photos and videos on the whole screen. Arrow keys, swiping and the strip at the bottom
 * move between them; the wheel, pinching and double-clicking zoom.
 */
export function MediaViewer({
  messages,
  mediaId,
  onChange,
  onClose,
  onGoTo,
}: {
  /** Messages to page through, oldest first. */
  messages: Message[];
  /** The one on show, or null when closed. */
  mediaId: number | null;
  onChange: (mediaId: number) => void;
  onClose: () => void;
  /** Shows the message in the chat. */
  onGoTo: (messageId: number) => void;
}) {
  const items = messages.flatMap((message) => visualMedia(message).map((media) => ({ media, message })));
  const index = items.findIndex((item) => item.media.id === mediaId);
  const item = items[index];

  return (
    <Dialog.Root open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-[#07060f]/95 backdrop-blur-md" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 flex flex-col text-white outline-none">
          {item && <Stage items={items} index={index} item={item} onChange={onChange} onClose={onClose} onGoTo={onGoTo} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Stage({
  items,
  index,
  item,
  onChange,
  onClose,
  onGoTo,
}: {
  items: ViewerItem[];
  index: number;
  item: ViewerItem;
  onChange: (mediaId: number) => void;
  onClose: () => void;
  onGoTo: (messageId: number) => void;
}) {
  const { t } = useTranslation();
  const meId = useAuthStore((s) => s.user?.id);
  const download = useDownload();
  const { media, message } = item;
  const [zoom, setZoom] = useState(1);
  const go = (step: number) => {
    const next = items[index + step];
    if (!next) return;
    setZoom(1);
    onChange(next.media.id);
  };

  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      // A focused video uses the arrows to skip.
      if (event.target instanceof HTMLVideoElement) return;
      const forward = (event.key === "ArrowRight") === (document.documentElement.dir !== "rtl");
      event.preventDefault();
      goRef.current(forward ? 1 : -1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-1 px-3 md:px-5">
        <div className="min-w-0 flex-1 px-1">
          <Dialog.Title className="truncate text-sm font-bold">
            <bdi>{message.sender.id === meId ? t("chat.bubble.you") : message.sender.name}</bdi>
          </Dialog.Title>
          <p className="truncate text-xs text-white/70">
            {formatDayLabel(message.created_at)} · {formatTime(message.created_at)}
            {items.length > 1 && ` · ${t("chat.media.position", { index: formatNumber(index + 1), total: formatNumber(items.length) })}`}
          </p>
        </div>
        {media.kind === "image" && (
          <span className="hidden sm:contents">
            <ToolButton icon={ZoomOut} label={t("chat.media.zoomOut")} disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z / 1.5))} />
            <ToolButton icon={ZoomIn} label={t("chat.media.zoomIn")} disabled={zoom >= MAX_ZOOM} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z * 1.5))} />
          </span>
        )}
        <ToolButton icon={MessageSquareText} label={t("chat.media.showInChat")} onClick={() => onGoTo(message.id)} />
        <ToolButton icon={Download} label={t("chat.media.download")} onClick={() => void download(media)} />
        <ToolButton icon={X} label={t("common.close")} onClick={onClose} />
      </header>

      <div className="relative min-h-0 flex-1">
        {media.kind === "video" ? (
          <VideoStage key={media.id} media={media} />
        ) : (
          <PhotoStage key={media.id} media={media} zoom={zoom} setZoom={setZoom} onSwipe={go} onBackdrop={onClose} />
        )}
        <SideButton side="start" label={t("chat.media.previous")} disabled={index === 0} onClick={() => go(-1)}>
          <ChevronLeft className="size-6 rtl:rotate-180" aria-hidden="true" />
        </SideButton>
        <SideButton side="end" label={t("chat.media.next")} disabled={index === items.length - 1} onClick={() => go(1)}>
          <ChevronRight className="size-6 rtl:rotate-180" aria-hidden="true" />
        </SideButton>
      </div>

      <footer className="shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {message.body && (
          <p dir="auto" className="scrollbar-thin mx-auto mb-3 max-h-24 max-w-2xl overflow-y-auto text-center text-[0.9375rem] leading-relaxed whitespace-pre-wrap">
            {message.body}
          </p>
        )}
        {items.length > 1 && <Strip items={items} index={index} onPick={(id) => (setZoom(1), onChange(id))} />}
      </footer>
    </>
  );
}

function PhotoStage({
  media,
  zoom,
  setZoom,
  onSwipe,
  onBackdrop,
}: {
  media: MessageMedia;
  zoom: number;
  setZoom: (update: (zoom: number) => number) => void;
  onSwipe: (step: number) => void;
  onBackdrop: () => void;
}) {
  const { t } = useTranslation();
  const thumbnail = useThumbnail(media);
  const full = useMediaFile(media, true);
  const boxRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startX: 0, startY: 0, moved: false, pinch: 0, pinched: false });
  const shown = zoom > 1 ? offset : { x: dragging ? offset.x : 0, y: 0 };

  // React listens to the wheel passively, which can't stop the page from zooming too.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((z) => Math.min(MAX_ZOOM, Math.max(1, z * Math.exp(-event.deltaY * 0.0022))));
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [setZoom]);

  const clamp = (x: number, y: number) => {
    const box = boxRef.current;
    if (!box || zoom <= 1) return { x, y: 0 };
    const limitX = (box.clientWidth * (zoom - 1)) / 2;
    const limitY = (box.clientHeight * (zoom - 1)) / 2;
    return { x: Math.max(-limitX, Math.min(limitX, x)), y: Math.max(-limitY, Math.min(limitY, y)) };
  };

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) gesture.current = { startX: event.clientX, startY: event.clientY, moved: false, pinch: 0, pinched: false };
    else gesture.current = { ...gesture.current, pinch: spread(), pinched: true };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size > 1) {
      const now = spread();
      const { pinch } = gesture.current;
      if (pinch > 0) setZoom((z) => Math.min(MAX_ZOOM, Math.max(1, (z * now) / pinch)));
      gesture.current.pinch = now;
      return;
    }
    if (Math.hypot(event.clientX - gesture.current.startX, event.clientY - gesture.current.startY) > 6) gesture.current.moved = true;
    setOffset((o) => clamp(o.x + event.clientX - before.x, o.y + event.clientY - before.y));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId) || pointers.current.size > 0) return;
    setDragging(false);
    const { startX, moved, pinched } = gesture.current;
    if (zoom > 1 || pinched) return;
    setOffset({ x: 0, y: 0 });
    const distance = event.clientX - startX;
    if (Math.abs(distance) > SWIPE_PX) onSwipe((distance < 0) === (document.documentElement.dir !== "rtl") ? 1 : -1);
    else if (!moved && event.pointerType === "mouse") {
      // Beside the photo closes the viewer; the photo itself is for zooming.
      const photo = boxRef.current?.querySelector("img")?.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (photo && (x < photo.left || x > photo.right || y < photo.top || y > photo.bottom)) onBackdrop();
    }
  };

  const blob = full.data ?? thumbnail.data;
  return (
    <div
      ref={boxRef}
      className={cn("absolute inset-0 touch-none overflow-hidden select-none", zoom > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => {
        setOffset({ x: 0, y: 0 });
        setZoom((z) => (z > 1 ? 1 : 2.5));
      }}
    >
      {blob ? (
        <BlobImage
          blob={blob}
          alt={t("chat.media.photo")}
          // Sized by its real dimensions, so the small picture and the full one swap unnoticed.
          width={media.width ?? undefined}
          height={media.height ?? undefined}
          className={cn(
            "pointer-events-none absolute inset-0 m-auto h-auto max-h-full w-auto max-w-[calc(100%-1rem)] animate-fade-in rounded-lg object-contain md:max-w-[calc(100%-10rem)]",
            !dragging && "transition-transform duration-200",
          )}
          style={{ transform: `translate3d(${shown.x}px, ${shown.y}px, 0) scale(${zoom})` }}
        />
      ) : null}
      {full.isPending && <Loader2 className="absolute inset-0 m-auto size-8 animate-spin text-white/80" aria-label={t("chat.media.loading")} />}
      {full.isError && !blob && <p className="absolute inset-0 grid place-items-center text-sm text-white/80">{t("chat.media.loadFailed")}</p>}
    </div>
  );
}

function VideoStage({ media }: { media: MessageMedia }) {
  const { t } = useTranslation();
  const link = useMediaLink(media, true);
  const [failed, setFailed] = useState(false);
  return (
    <div className="absolute inset-0 flex items-center justify-center px-2 md:px-20">
      {link.isError || failed ? (
        <p className="max-w-xs text-center text-sm text-white/80">{t("chat.media.videoFailed")}</p>
      ) : link.data ? (
        <video
          src={link.data.url}
          controls
          autoPlay
          playsInline
          onError={() => setFailed(true)}
          className="max-h-full max-w-full rounded-lg bg-black outline-none"
          aria-label={t("chat.media.video")}
        />
      ) : (
        <Loader2 className="size-8 animate-spin text-white/80" aria-label={t("chat.media.loading")} />
      )}
    </div>
  );
}

function Strip({ items, index, onPick }: { items: ViewerItem[]; index: number; onPick: (mediaId: number) => void }) {
  const { t } = useTranslation();
  const currentRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [index]);
  // Only those nearby: a long chat may have hundreds.
  const from = Math.max(0, index - 15);
  return (
    <ul className="scrollbar-thin mx-auto flex w-fit max-w-full gap-1.5 overflow-x-auto p-1" aria-label={t("chat.media.all")}>
      {items.slice(from, index + 16).map(({ media }, i) => {
        const current = from + i === index;
        return (
          <li key={media.id} className="shrink-0">
            <button
              ref={current ? currentRef : undefined}
              type="button"
              aria-current={current}
              aria-label={t("chat.media.position", { index: formatNumber(from + i + 1), total: formatNumber(items.length) })}
              onClick={() => onPick(media.id)}
              className={cn(
                "block size-12 overflow-hidden rounded-xl bg-white/10 outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-white",
                current ? "ring-2 ring-white" : "opacity-55 hover:opacity-100",
              )}
            >
              <StripImage media={media} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function StripImage({ media }: { media: MessageMedia }) {
  const { data } = useThumbnail(media);
  return data ? <BlobImage blob={data} alt="" className="size-full object-cover" /> : null;
}

function ToolButton({ icon: Icon, label, onClick, disabled }: { icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-10 shrink-0 place-items-center rounded-full text-white/85 outline-none transition-colors hover:bg-white/12 hover:text-white focus-visible:ring-2 focus-visible:ring-white disabled:opacity-35"
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}

function SideButton({
  side,
  label,
  disabled,
  onClick,
  children,
}: {
  side: "start" | "end";
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  if (disabled) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "absolute top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white md:grid",
        side === "start" ? "start-4" : "end-4",
      )}
    >
      {children}
    </button>
  );
}
