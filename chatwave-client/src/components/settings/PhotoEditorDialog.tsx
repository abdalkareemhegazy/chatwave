import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Dialog } from "radix-ui";
import { ImageOff, Loader2, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { centeredCrop, clampCrop, maxZoom, renderCrop, type Crop, type Size } from "../../lib/cropImage";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { dialogContent, dialogDescription, dialogOverlay, dialogTitle } from "../ui/dialogStyles";
import { IconButton } from "../ui/IconButton";

/** A picture someone picked, with an object URL to show it. Whoever makes the URL revokes it. */
export interface PickedPhoto {
  file: File;
  url: string;
}

interface PhotoEditorDialogProps {
  /** The picture to adjust; null keeps the editor closed. */
  photo: PickedPhoto | null;
  /** True while the adjusted photo is being uploaded. */
  saving: boolean;
  onCancel: () => void;
  /** Called with the cropped square, ready to upload. */
  onSave: (photo: File) => void;
  /** The picture couldn't be turned into a file. */
  onError: () => void;
}

/** How far one press of an arrow key moves the picture, and one press of a zoom button zooms. */
const NUDGE = 16;
const ZOOM_STEP = 0.25;

/**
 * Before a new profile photo is saved: drag it into place and zoom, inside the circle it
 * will be shown in. Works with a mouse (drag, wheel), touch (drag, pinch) and the keyboard
 * (arrow keys, plus and minus, or the slider).
 */
export function PhotoEditorDialog({ photo, saving, onCancel, onSave, onError }: PhotoEditorDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog.Root open={photo !== null} onOpenChange={(open) => !open && !saving && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content className={`${dialogContent} top-[6vh] max-h-[90vh] max-w-md`}>
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div>
              <Dialog.Title className={dialogTitle}>{t("settings.profile.editor.title")}</Dialog.Title>
              <Dialog.Description className={dialogDescription}>{t("settings.profile.editor.description")}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <IconButton icon={X} label={t("common.close")} size="sm" className="-me-2 -mt-1" disabled={saving} />
            </Dialog.Close>
          </div>

          {/* Keyed by the picture, so a new one starts centered. */}
          {photo && <Editor key={photo.url} photo={photo} saving={saving} onCancel={onCancel} onSave={onSave} onError={onError} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Editor({ photo, saving, onCancel, onSave, onError }: Omit<PhotoEditorDialogProps, "photo"> & { photo: PickedPhoto }) {
  const { t } = useTranslation();
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  /** The stage's width on screen (it's square). */
  const [stage, setStage] = useState(0);
  /** The picture's own size, once it has loaded. */
  const [image, setImage] = useState<Size | null>(null);
  const [crop, setCrop] = useState<Crop>({ cx: 0, cy: 0, zoom: 1 });
  const [failed, setFailed] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [dragging, setDragging] = useState(false);

  const busy = saving || rendering;
  const ready = image !== null && stage > 0;
  const limit = image ? maxZoom(image) : 1;
  /** Screen pixels per picture pixel at a given zoom. */
  const scaleAt = (zoom: number) => (image ? (stage / Math.min(image.width, image.height)) * zoom : 1);
  const scale = scaleAt(crop.zoom);

  const change = (update: (current: Crop) => Crop) => {
    if (image && !busy) setCrop((current) => clampCrop(image, update(current)));
  };
  const zoomBy = (factor: number) => change((current) => ({ ...current, zoom: current.zoom * factor }));
  const zoomTo = (zoom: number) => change((current) => ({ ...current, zoom }));
  /** Moves the picture by screen pixels (so the point under the circle moves the other way). */
  const moveBy = (dx: number, dy: number) =>
    change((current) => {
      const perPixel = scaleAt(current.zoom);
      return { ...current, cx: current.cx - dx / perPixel, cy: current.cy - dy / perPixel };
    });

  // Closing the editor while the picture is being prepared must not upload it afterwards.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setStage(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The wheel zooms. React's own wheel handler can't stop the dialog from scrolling.
  useEffect(() => {
    const element = stageRef.current;
    if (!element || !image || busy) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0015);
      setCrop((current) => clampCrop(image, { ...current, zoom: current.zoom * factor }));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [image, busy]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready || busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, next);

    if (pointers.current.size === 1) {
      moveBy(next.x - previous.x, next.y - previous.y);
      return;
    }
    // Two fingers: the change in the distance between them zooms.
    const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (!other) return;
    const before = Math.hypot(previous.x - other.x, previous.y - other.y);
    const after = Math.hypot(next.x - other.x, next.y - other.y);
    if (before > 0) zoomBy(after / before);
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-NUDGE, 0],
      ArrowRight: [NUDGE, 0],
      ArrowUp: [0, -NUDGE],
      ArrowDown: [0, NUDGE],
    };
    if (moves[event.key]) {
      event.preventDefault();
      moveBy(...moves[event.key]);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomTo(crop.zoom + ZOOM_STEP);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomTo(crop.zoom - ZOOM_STEP);
    }
  };

  const save = async () => {
    const element = imageRef.current;
    if (!element || !image || busy) return;
    setRendering(true);
    try {
      const cropped = await renderCrop(element, crop, photo.file.type);
      if (open.current) onSave(cropped);
    } catch {
      if (open.current) onError();
    } finally {
      if (open.current) setRendering(false);
    }
  };

  return (
    <>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-6 pt-5 pb-1">
        {/* Always left to right: the picture is placed with physical offsets. */}
        <div
          ref={stageRef}
          dir="ltr"
          role="group"
          tabIndex={ready && !failed ? 0 : -1}
          aria-label={t("settings.profile.editor.area")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
          className={cn(
            "relative mx-auto aspect-square w-full max-w-[20rem] touch-none overflow-hidden rounded-[1.75rem] bg-fg/8 outline-none select-none",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
            ready && !busy && (dragging ? "cursor-grabbing" : "cursor-grab"),
          )}
        >
          {!failed && (
            <img
              ref={imageRef}
              src={photo.url}
              alt=""
              draggable={false}
              onLoad={(event) => {
                const size = { width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight };
                setImage(size);
                setCrop(centeredCrop(size));
              }}
              onError={() => setFailed(true)}
              className={cn("pointer-events-none absolute top-0 left-0 max-w-none", !ready && "opacity-0")}
              style={
                image
                  ? {
                      width: image.width * scale,
                      height: image.height * scale,
                      transform: `translate3d(${stage / 2 - crop.cx * scale}px, ${stage / 2 - crop.cy * scale}px, 0)`,
                    }
                  : undefined
              }
            />
          )}

          {ready && !failed && (
            <>
              {/* What falls outside the circle is dimmed: it's saved, but people see the circle. */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#0a0818]/60 [mask-image:radial-gradient(circle_closest-side,transparent_calc(100%-1px),#000_100%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_0_2px_rgb(255_255_255/0.9),inset_0_0_0_3px_rgb(0_0_0/0.25)]"
              />
            </>
          )}

          {failed ? (
            <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger">
                <ImageOff className="size-6" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-fg-muted">{t("settings.profile.editor.failed")}</p>
            </div>
          ) : (
            !ready && (
              <div className="absolute inset-0 grid place-items-center" role="status">
                <Loader2 className="size-6 animate-spin text-fg-subtle" aria-label={t("settings.profile.editor.loading")} />
              </div>
            )
          )}
        </div>

        <div className="mx-auto mt-5 flex w-full max-w-[20rem] items-center gap-2">
          <IconButton
            icon={ZoomOut}
            label={t("settings.profile.editor.zoomOut")}
            size="sm"
            disabled={!ready || failed || busy || crop.zoom <= 1}
            onClick={() => zoomTo(crop.zoom - ZOOM_STEP)}
          />
          <input
            type="range"
            min={1}
            max={limit}
            step={0.01}
            value={crop.zoom}
            onChange={(event) => zoomTo(Number(event.target.value))}
            disabled={!ready || failed || busy || limit <= 1}
            aria-label={t("settings.profile.editor.zoom")}
            className="range-slider min-w-0 flex-1 rtl:[--range-angle:270deg]"
            style={{ "--range-fill": `${limit > 1 ? ((crop.zoom - 1) / (limit - 1)) * 100 : 0}%` } as CSSProperties}
          />
          <IconButton
            icon={ZoomIn}
            label={t("settings.profile.editor.zoomIn")}
            size="sm"
            disabled={!ready || failed || busy || crop.zoom >= limit}
            onClick={() => zoomTo(crop.zoom + ZOOM_STEP)}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/80 px-6 py-4">
        <Button
          variant="ghost"
          size="sm"
          disabled={!image || failed || busy}
          onClick={() => image && setCrop(centeredCrop(image))}
          className="-ms-2"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          {t("settings.profile.editor.reset")}
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} loading={busy} disabled={!ready || failed}>
            {busy ? t("settings.profile.editor.saving") : t("settings.profile.editor.save")}
          </Button>
        </div>
      </div>
    </>
  );
}
