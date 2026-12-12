import { cropDrawing, type PhotoCrop } from "../cropGeometry";
import { encodeUpload } from "./downscalePhoto";

export async function loadStoredPhoto(source: string): Promise<Blob> {
  const response = await fetch(source, { mode: "cors" });
  if (!response.ok) {
    throw new Error(`The photo to crop did not load: ${String(response.status)}.`);
  }
  return response.blob();
}

export async function renderCrop(source: Blob, crop: PhotoCrop): Promise<Blob> {
  const photo = await createImageBitmap(source, { imageOrientation: "from-image" });
  const drawing = cropDrawing(photo, crop);
  const canvas = new OffscreenCanvas(drawing.width, drawing.height);
  const context = canvas.getContext("2d");
  context?.setTransform(...drawing.transform);
  context?.drawImage(photo, 0, 0);
  photo.close();
  return encodeUpload(canvas);
}
