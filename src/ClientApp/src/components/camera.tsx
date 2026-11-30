import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { cn } from "./cn";

export interface CameraHandle {
  capture: () => Promise<Blob | null>;
}

interface CameraProps {
  ref: Ref<CameraHandle>;
  label: string;
  unavailable: ReactNode;
  className?: string;
}

const backCamera: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
};

function stop(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

async function open(video: HTMLVideoElement | null, left: () => boolean): Promise<MediaStream | null> {
  const opened = await navigator.mediaDevices.getUserMedia(backCamera);
  if (left()) {
    stop(opened);
    return null;
  }
  if (video !== null) {
    video.srcObject = opened;
  }
  return opened;
}

function frameOf(video: HTMLVideoElement | null): Promise<Blob | null> {
  if (video === null || video.videoWidth === 0) {
    return Promise.resolve(null);
  }
  const frame = new OffscreenCanvas(video.videoWidth, video.videoHeight);
  frame.getContext("2d")?.drawImage(video, 0, 0);
  return frame.convertToBlob({ type: "image/jpeg", quality: 0.92 });
}

// Browsers offer the camera only in a secure context; elsewhere navigator.mediaDevices is missing.
const hasCamera = () => "mediaDevices" in navigator;

export function Camera({ ref, label, unavailable, className }: CameraProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [isUnavailable, setUnavailable] = useState(() => !hasCamera());
  useEffect(() => {
    if (!hasCamera()) {
      return;
    }
    let left = false;
    const opening = open(video.current, () => left).catch(() => {
      setUnavailable(true);
      return null;
    });
    return () => {
      left = true;
      void opening.then((stream) => {
        if (stream !== null) {
          stop(stream);
        }
        return stream;
      });
    };
  }, []);
  useImperativeHandle(ref, () => ({ capture: () => frameOf(video.current) }));
  return isUnavailable ? (
    unavailable
  ) : (
    <video ref={video} aria-label={label} autoPlay playsInline muted className={cn("object-cover", className)} />
  );
}
