/**
 * Getting photos, videos and files ready to send, on this device: photos are scaled to a
 * sensible size (which also leaves out where they were taken), and photos and videos get a
 * small picture to show at once while the rest loads.
 */

/** Same limits as the API (UploadController and StoreMessageRequest). */
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_ATTACHMENTS = 10;

/** Photos are sent at most this many pixels across. */
const MAX_PHOTO_SIDE = 2560;
const THUMBNAIL_SIDE = 640;
const MAX_THUMBNAIL_BYTES = 190_000;

/** What browsers can show. Anything else is sent as a file. */
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];

export interface Attachment {
  id: string;
  kind: "image" | "video" | "file";
  file: File;
  thumbnail: Blob | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
}

export const isVisual = (file: File) => PHOTO_TYPES.includes(file.type) || VIDEO_TYPES.includes(file.type);

let nextId = 0;

/** Works out what a file is and prepares it. Never fails: what can't be shown is a file. */
export async function prepareAttachment(file: File, asFile: boolean): Promise<Attachment> {
  const plain: Attachment = {
    id: `attachment-${++nextId}`,
    kind: "file",
    file,
    thumbnail: null,
    width: null,
    height: null,
    durationMs: null,
  };
  if (asFile || !isVisual(file)) return plain;
  try {
    return { ...plain, ...(PHOTO_TYPES.includes(file.type) ? await preparePhoto(file) : await prepareVideo(file)) };
  } catch {
    return plain;
  }
}

async function preparePhoto(file: File): Promise<Partial<Attachment>> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;
    const thumbnail = await makeThumbnail(bitmap, width, height);
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(width, height));
    // Animations would lose their movement, and small lossless pictures gain nothing.
    if (file.type === "image/gif" || (file.type !== "image/jpeg" && scale === 1)) {
      return { kind: "image", thumbnail, width, height };
    }

    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
    const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
    const blob = await encode(draw(bitmap, size.width, size.height, type === "image/jpeg"), type, 0.88);
    const name = type === "image/png" ? file.name.replace(/\.\w+$/, ".png") : file.name;
    return { kind: "image", thumbnail, ...size, file: new File([blob], name, { type }) };
  } finally {
    bitmap.close();
  }
}

async function prepareVideo(file: File): Promise<Partial<Attachment>> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    const loaded = once(video, "loadeddata");
    video.src = url;
    await loaded;
    const { videoWidth: width, videoHeight: height, duration } = video;
    if (!width || !height) throw new Error("No picture in this video.");
    // The very first frame is often black.
    if (Number.isFinite(duration) && duration > 0.4) {
      const sought = once(video, "seeked");
      video.currentTime = Math.min(1, duration / 4);
      await sought;
    }
    return {
      kind: "video",
      thumbnail: await makeThumbnail(video, width, height),
      width,
      height,
      durationMs: Number.isFinite(duration) ? Math.round(duration * 1000) : null,
    };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function once(video: HTMLVideoElement, event: "loadeddata" | "seeked"): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("The video took too long to open.")), 10_000);
    const settle = (finish: () => void) => () => {
      window.clearTimeout(timer);
      finish();
    };
    video.addEventListener(event, settle(resolve), { once: true });
    video.addEventListener("error", settle(() => reject(new Error("The video can't be opened."))), { once: true });
  });
}

function draw(source: CanvasImageSource, width: number, height: number, onWhite: boolean): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  if (onWhite) {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be encoded."))), type, quality),
  );
}

async function makeThumbnail(source: CanvasImageSource, width: number, height: number): Promise<Blob | null> {
  const scale = Math.min(1, THUMBNAIL_SIDE / Math.max(width, height));
  const canvas = draw(source, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), true);
  for (const quality of [0.78, 0.5, 0.3]) {
    const blob = await encode(canvas, "image/jpeg", quality);
    if (blob.size <= MAX_THUMBNAIL_BYTES) return blob;
  }
  return null;
}
