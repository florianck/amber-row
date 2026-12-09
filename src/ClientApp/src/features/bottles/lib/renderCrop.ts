import { cropDrawing, type PhotoCrop } from "../cropGeometry";
import { encodeUpload } from "./downscalePhoto";

async function loadPhoto(source: string): Promise<ImageBitmap> {
  const response = await fetch(source, { mode: "cors" });
  if (!response.ok) {
    throw new Error(`The photo to crop did not load: ${String(response.status)}.`);
  }
  return createImageBitmap(await response.blob(), { imageOrientation: "from-image" });
}

export async function renderCrop(source: string, crop: PhotoCrop): Promise<Blob> {
  const photo = await loadPhoto(source);
  const drawing = cropDrawing(photo, crop);
  const canvas = new OffscreenCanvas(drawing.width, drawing.height);
  const context = canvas.getContext("2d");
  context?.setTransform(...drawing.transform);
  context?.drawImage(photo, 0, 0);
  photo.close();
  return encodeUpload(canvas);
}
