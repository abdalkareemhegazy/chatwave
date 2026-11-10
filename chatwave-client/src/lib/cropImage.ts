/**
 * Cropping a picture to a square (profile photos). A crop is described in the picture's own
 * pixels, so it doesn't depend on how large the editor happens to be on screen.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Crop {
  /** The point of the picture at the middle of the square. */
  cx: number;
  cy: number;
  /** 1 fits the picture's shorter side; higher numbers zoom in. */
  zoom: number;
}

/** Saved photos are at most this many pixels across (they're shown far smaller). */
export const OUTPUT_SIZE = 512;

/** Zooming stops here, or earlier when the square would cover fewer pixels than this. */
const MAX_ZOOM = 4;
const SMALLEST_SQUARE = 96;

export function maxZoom(image: Size): number {
  return Math.max(1, Math.min(MAX_ZOOM, Math.min(image.width, image.height) / SMALLEST_SQUARE));
}

/** The side of the square, in the picture's pixels. */
export function cropSide(image: Size, zoom: number): number {
  return Math.min(image.width, image.height) / zoom;
}

/** The whole shorter side, centered. */
export function centeredCrop(image: Size): Crop {
  return { cx: image.width / 2, cy: image.height / 2, zoom: 1 };
}

/** Keeps the zoom in range and the square inside the picture. */
export function clampCrop(image: Size, crop: Crop): Crop {
  const zoom = Math.min(maxZoom(image), Math.max(1, crop.zoom));
  const half = cropSide(image, zoom) / 2;
  return {
    zoom,
    cx: Math.min(image.width - half, Math.max(half, crop.cx)),
    cy: Math.min(image.height - half, Math.max(half, crop.cy)),
  };
}

/**
 * Draws the square to a new image file, scaled down to OUTPUT_SIZE (never up). PNG and WebP
 * sources stay PNG so transparency survives; everything else becomes a JPEG.
 */
export async function renderCrop(image: HTMLImageElement, crop: Crop, sourceType: string): Promise<File> {
  const side = cropSide({ width: image.naturalWidth, height: image.naturalHeight }, crop.zoom);
  const size = Math.max(1, Math.min(OUTPUT_SIZE, Math.round(side)));
  const keepAlpha = sourceType === "image/png" || sourceType === "image/webp";

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");

  if (!keepAlpha) {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(image, crop.cx - side / 2, crop.cy - side / 2, side, side, 0, 0, size, size);

  const type = keepAlpha ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error("The picture could not be encoded.");
  return new File([blob], keepAlpha ? "photo.png" : "photo.jpg", { type });
}
