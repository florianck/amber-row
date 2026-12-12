import type { WatchedPhoto } from "../autofill";

export const uploading = (preview: string): WatchedPhoto => ({ preview, status: "uploading" });

export const stored = (preview: string, key: string): WatchedPhoto => ({ preview, status: "stored", key });

export const refused = (preview: string): WatchedPhoto => ({ preview, status: "refused" });

export function aPhotoWatch(initial: WatchedPhoto[] = []) {
  let listener: ((photos: WatchedPhoto[]) => void) | null = null;
  return {
    watch: (heard: (photos: WatchedPhoto[]) => void) => {
      listener = heard;
      heard(initial);
      return () => {
        listener = null;
      };
    },
    show: (...photos: WatchedPhoto[]) => {
      listener?.(photos);
    },
    watched: () => listener !== null,
  };
}
