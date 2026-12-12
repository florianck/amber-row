export const longestSide = 2000;
const largestUpload = 1_000_000;
const qualities = [0.85, 0.75, 0.65, 0.55, 0.45] as const;
const lowestQuality = 0.45;

async function asJpeg(canvas: OffscreenCanvas, [quality = lowestQuality, ...lower]: readonly number[]): Promise<Blob> {
  const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality });
  return jpeg.size <= largestUpload || lower.length === 0 ? jpeg : asJpeg(canvas, lower);
}

export const encodeUpload = (canvas: OffscreenCanvas): Promise<Blob> => asJpeg(canvas, qualities);

export async function downscalePhoto(photo: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(photo).catch(() => null);
  if (bitmap === null) {
    return photo;
  }
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return encodeUpload(canvas);
}
