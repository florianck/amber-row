import type { WatchedPhoto } from "../autofill";

const noPhoto: WatchedPhoto = { status: "none" };

export function aPhotoWatch(initial = noPhoto) {
  let listener: ((photo: WatchedPhoto) => void) | null = null;
  return {
    watch: (heard: (photo: WatchedPhoto) => void) => {
      listener = heard;
      heard(initial);
      return () => {
        listener = null;
      };
    },
    show: (photo: WatchedPhoto) => {
      listener?.(photo);
    },
    watched: () => listener !== null,
  };
}
