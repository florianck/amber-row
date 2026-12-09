import { longestSide } from "./lib/downscalePhoto";

export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhotoCrop {
  area: CropArea;
  rotation: number;
}

interface Size {
  width: number;
  height: number;
}

export type Transform = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

export interface CropDrawing extends Size {
  transform: Transform;
}

const smallestPrintableHeight = 900;

export const tooSmallToPrint = (area: CropArea): boolean => area.height < smallestPrintableHeight;

export function cropDrawing(photo: Size, { area, rotation }: PhotoCrop): CropDrawing {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const turnedWidth = Math.abs(cos * photo.width) + Math.abs(sin * photo.height);
  const turnedHeight = Math.abs(sin * photo.width) + Math.abs(cos * photo.height);
  const scale = Math.min(1, longestSide / Math.max(area.width, area.height));
  const centreX = turnedWidth / 2 - area.x;
  const centreY = turnedHeight / 2 - area.y;
  return {
    width: Math.round(area.width * scale),
    height: Math.round(area.height * scale),
    transform: [
      scale * cos,
      scale * sin,
      -scale * sin,
      scale * cos,
      scale * (centreX - (cos * photo.width - sin * photo.height) / 2),
      scale * (centreY - (sin * photo.width + cos * photo.height) / 2),
    ],
  };
}
