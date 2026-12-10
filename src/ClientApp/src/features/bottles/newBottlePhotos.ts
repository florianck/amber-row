import { createReducerStore } from "../../state/createReducerStore";
import type { PhotoCrop } from "./cropGeometry";
import { type ProblemMessage, problemMessage } from "./lib/messages";
import { maximumPhotos } from "./lib/PhotoTiles";
import { renderCrop } from "./lib/renderCrop";
import { storePhoto, uploadPhoto } from "./lib/storePhoto";

interface Cropped {
  shown?: string;
}

interface Replacing {
  key: string;
  shown: string;
}

export type NewBottlePhoto =
  | ({ status: "uploading"; preview: string; replacing?: Replacing } & Cropped)
  | ({ status: "stored"; preview: string; key: string; problem?: ProblemMessage } & Cropped)
  | { status: "refused"; preview: string; problem: ProblemMessage };

type Uploading = Extract<NewBottlePhoto, { status: "uploading" }>;
type Stored = Extract<NewBottlePhoto, { status: "stored" }>;

export interface NewBottlePhotos {
  photos: NewBottlePhoto[];
  starred: string | null;
  tooMany: boolean;
}

export type NewBottlePhotosAction =
  | { type: "picked"; previews: string[]; tooMany: boolean }
  | { type: "stored"; preview: string; key: string }
  | { type: "refused"; preview: string; problem: ProblemMessage }
  | { type: "cropping"; preview: string }
  | { type: "cropped"; preview: string; shown: string }
  | { type: "starred"; preview: string }
  | { type: "removed"; preview: string };

export const noPhotos: NewBottlePhotos = { photos: [], starred: null, tooMany: false };

export const shownOf = (photo: NewBottlePhoto): string =>
  photo.status === "refused" ? photo.preview : (photo.shown ?? photo.preview);

function heldPreviewsOf(photo: NewBottlePhoto): string[] {
  const shown = shownOf(photo);
  return isBeingCropped(photo) && photo.replacing.shown !== shown ? [shown, photo.replacing.shown] : [shown];
}

const croppedAs = (shown: string | undefined): Cropped => (shown === undefined ? {} : { shown });

interface SlotChange<Slot extends NewBottlePhoto> {
  from: (photo: NewBottlePhoto) => photo is Slot;
  to: (photo: Slot) => NewBottlePhoto;
}

function changed<Slot extends NewBottlePhoto>(
  state: NewBottlePhotos,
  preview: string,
  { from, to }: SlotChange<Slot>,
): NewBottlePhotos {
  const slot = state.photos.find((photo): photo is Slot => photo.preview === preview && from(photo));
  return slot === undefined
    ? state
    : { ...state, photos: state.photos.map((photo) => (photo === slot ? to(slot) : photo)) };
}

const isUploading = (photo: NewBottlePhoto): photo is Uploading => photo.status === "uploading";

const isStored = (photo: NewBottlePhoto): photo is Stored => photo.status === "stored";

const isBeingCropped = (photo: NewBottlePhoto): photo is Uploading & { replacing: Replacing } =>
  isUploading(photo) && photo.replacing !== undefined;

function refusedAs(photo: Uploading, problem: ProblemMessage): NewBottlePhoto {
  return photo.replacing === undefined
    ? { status: "refused", preview: photo.preview, problem }
    : { status: "stored", preview: photo.preview, shown: photo.replacing.shown, key: photo.replacing.key, problem };
}

export function newBottlePhotos(state: NewBottlePhotos, action: NewBottlePhotosAction): NewBottlePhotos {
  switch (action.type) {
    case "picked": {
      const added = action.previews.map((preview): NewBottlePhoto => ({ status: "uploading", preview }));
      return { ...state, photos: [...state.photos, ...added].slice(0, maximumPhotos), tooMany: action.tooMany };
    }
    case "stored": {
      return changed(state, action.preview, {
        from: isUploading,
        to: (photo) => ({ status: "stored", preview: photo.preview, ...croppedAs(photo.shown), key: action.key }),
      });
    }
    case "refused": {
      return changed(state, action.preview, {
        from: isUploading,
        to: (photo) => refusedAs(photo, action.problem),
      });
    }
    case "cropping": {
      return changed(state, action.preview, {
        from: isStored,
        to: (photo) => ({
          status: "uploading",
          preview: photo.preview,
          ...croppedAs(photo.shown),
          replacing: { key: photo.key, shown: shownOf(photo) },
        }),
      });
    }
    case "cropped": {
      return changed(state, action.preview, {
        from: isBeingCropped,
        to: (photo) => ({ ...photo, shown: action.shown }),
      });
    }
    case "starred": {
      return state.photos.some((photo) => photo.preview === action.preview && photo.status === "stored")
        ? { ...state, starred: action.preview }
        : state;
    }
    case "removed": {
      return {
        photos: state.photos.filter((photo) => photo.preview !== action.preview),
        starred: state.starred === action.preview ? null : state.starred,
        tooMany: false,
      };
    }
  }
}

const keyedOf = (state: NewBottlePhotos) =>
  state.photos.flatMap((photo) => {
    if (isStored(photo)) {
      return [{ preview: photo.preview, key: photo.key }];
    }
    return isBeingCropped(photo) ? [{ preview: photo.preview, key: photo.replacing.key }] : [];
  });

function mainOf(state: NewBottlePhotos) {
  const keyed = keyedOf(state);
  return keyed.find((photo) => photo.preview === state.starred) ?? keyed[0] ?? null;
}

export const mainPhotoOf = (state: NewBottlePhotos): string | null => mainOf(state)?.preview ?? null;

export const storedPhotosOf = (state: NewBottlePhotos): { photos: string[]; mainPhoto: string | null } => ({
  photos: keyedOf(state).map((photo) => photo.key),
  mainPhoto: mainOf(state)?.key ?? null,
});

const store = createReducerStore(newBottlePhotos, noPhotos);

export const useNewBottlePhotos = () => store.useSelector((state) => state);

export const useNewBottlePhotoUploading = () =>
  store.useSelector((state) => state.photos.some((photo) => photo.status === "uploading"));

export const storedNewBottlePhotos = () => storedPhotosOf(store.getState());

export function watchNewBottlePhotos(listener: (photos: NewBottlePhoto[]) => void): () => void {
  listener(store.getState().photos);
  return store.subscribe((state) => {
    listener(state.photos);
  });
}

export const starNewBottlePhoto = (preview: string) => {
  store.dispatch({ type: "starred", preview });
};

const images = new Map<string, Blob>();

function previewOf(photo: Blob): string {
  const preview = URL.createObjectURL(photo);
  images.set(preview, photo);
  return preview;
}

function release(previews: string[]): void {
  const held = new Set(store.getState().photos.flatMap((photo) => heldPreviewsOf(photo)));
  for (const preview of previews) {
    if (!held.has(preview) && images.delete(preview)) {
      URL.revokeObjectURL(preview);
    }
  }
}

export function removeNewBottlePhoto(preview: string): void {
  const removed = store.getState().photos.filter((photo) => photo.preview === preview);
  store.dispatch({ type: "removed", preview });
  release(removed.flatMap((photo) => heldPreviewsOf(photo)));
}

export function forgetNewBottlePhotos(): void {
  store.reset();
  release([...images.keys()]);
}

async function upload(photo: Blob, preview: string): Promise<void> {
  try {
    store.dispatch({ type: "stored", preview, key: await storePhoto(photo) });
  } catch (error) {
    store.dispatch({ type: "refused", preview, problem: problemMessage(error) });
  }
}

export async function takeNewBottlePhotos(photos: Blob[]): Promise<void> {
  const free = maximumPhotos - store.getState().photos.length;
  const taken = photos.slice(0, free).map((photo) => ({ photo, preview: previewOf(photo) }));
  store.dispatch({ type: "picked", previews: taken.map(({ preview }) => preview), tooMany: photos.length > free });
  await Promise.all(taken.map(({ photo, preview }) => upload(photo, preview)));
}

async function uploadCrop(preview: string, source: Blob, crop: PhotoCrop): Promise<string[]> {
  let rendered: string[] = [];
  try {
    const photo = await renderCrop(source, crop);
    const shown = previewOf(photo);
    rendered = [shown];
    store.dispatch({ type: "cropped", preview, shown });
    store.dispatch({ type: "stored", preview, key: await uploadPhoto(photo) });
  } catch (error) {
    store.dispatch({ type: "refused", preview, problem: problemMessage(error) });
  }
  return rendered;
}

export async function cropNewBottlePhoto(preview: string, crop: PhotoCrop): Promise<void> {
  const slot = store.getState().photos.find((photo) => photo.preview === preview && photo.status === "stored");
  const source = slot === undefined ? undefined : images.get(shownOf(slot));
  if (slot !== undefined && source !== undefined) {
    store.dispatch({ type: "cropping", preview });
    release([shownOf(slot), ...(await uploadCrop(preview, source, crop))]);
  }
}
