import { type ReactNode, type Ref, useImperativeHandle, useRef } from "react";
import { cn } from "../../../components/cn";
import { showBackCamera, useBackCameraAvailable } from "../backCamera";

export interface CameraHandle {
  capture: () => Promise<Blob | null>;
}

interface CameraProps {
  ref: Ref<CameraHandle>;
  label: string;
  unavailable: ReactNode;
  className?: string;
}

function frameOf(video: HTMLVideoElement | null): Promise<Blob | null> {
  if (video === null || video.videoWidth === 0) {
    return Promise.resolve(null);
  }
  const frame = new OffscreenCanvas(video.videoWidth, video.videoHeight);
  frame.getContext("2d")?.drawImage(video, 0, 0);
  return frame.convertToBlob({ type: "image/jpeg", quality: 0.92 });
}

export function Camera({ ref, label, unavailable, className }: CameraProps) {
  const video = useRef<HTMLVideoElement>(null);
  useImperativeHandle(ref, () => ({ capture: () => frameOf(video.current) }));
  return useBackCameraAvailable() ? (
    <video
      ref={(element) => {
        video.current = element;
        return element === null ? undefined : showBackCamera(element);
      }}
      aria-label={label}
      autoPlay
      playsInline
      muted
      className={cn("object-cover", className)}
    />
  ) : (
    unavailable
  );
}
