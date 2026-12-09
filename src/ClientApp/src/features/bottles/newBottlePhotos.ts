import { createReducerStore } from "../../state/createReducerStore";
import { type ProblemMessage, problemMessage } from "./lib/messages";
import { maximumPhotos } from "./lib/PhotoTiles";
import { storePhoto } from "./lib/storePhoto";

export type NewBottlePhoto =
  | { status: "uploading"; preview: string }
  | { status: "stored"; preview: string; key: string }
  | { status: "refused"; preview: string; problem: ProblemMessage };

export interface NewBottlePhotos {
  photos: NewBottlePhoto[];
  starred: string | null;
  tooMany: boolean;
}

export type NewBottlePhotosAction =
  | { type: "picked"; previews: string[]; tooMany: boolean }
  | { type: "stored"; preview: string; key: string }
  | { type: "refused"; preview: string; problem: ProblemMessage }
  | { type: "starred"; preview: string }
  | { type: "removed"; preview: string };

export const noPhotos: NewBottlePhotos = { photos: [], starred: null, tooMany: false };

function settled(state: NewBottlePhotos, preview: string, settle: NewBottlePhoto): NewBottlePhotos {
  const uploading = state.photos.some((photo) => photo.preview === preview && photo.status === "uploading");
  return uploading
    ? { ...state, photos: state.photos.map((photo) => (photo.preview === preview ? settle : photo)) }
    : state;
}

export function newBottlePhotos(state: NewBottlePhotos, action: NewBottlePhotosAction): NewBottlePhotos {
  switch (action.type) {
    case "picked": {
      const added = action.previews.map((preview): NewBottlePhoto => ({ status: "uploading", preview }));
      return { ...state, photos: [...state.photos, ...added].slice(0, maximumPhotos), tooMany: action.tooMany };
    }
    case "stored": {
      return settled(state, action.preview, { status: "stored", preview: action.preview, key: action.key });
    }
    case "refused": {
      return settled(state, action.preview, { status: "refused", preview: action.preview, problem: action.problem });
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

const storedOf = (state: NewBottlePhotos) =>
  state.photos.filter((photo): photo is Extract<NewBottlePhoto, { status: "stored" }> => photo.status === "stored");

function mainOf(state: NewBottlePhotos) {
  const stored = storedOf(state);
  return stored.find((photo) => photo.preview === state.starred) ?? stored[0] ?? null;
}

export const mainPhotoOf = (state: NewBottlePhotos): string | null => mainOf(state)?.preview ?? null;

export const storedPhotosOf = (state: NewBottlePhotos): { photos: string[]; mainPhoto: string | null } => ({
  photos: storedOf(state).map((photo) => photo.key),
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

export function removeNewBottlePhoto(preview: string): void {
  URL.revokeObjectURL(preview);
  store.dispatch({ type: "removed", preview });
}

export function forgetNewBottlePhotos(): void {
  for (const photo of store.getState().photos) {
    URL.revokeObjectURL(photo.preview);
  }
  store.reset();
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
  const taken = photos.slice(0, free).map((photo) => ({ photo, preview: URL.createObjectURL(photo) }));
  store.dispatch({ type: "picked", previews: taken.map(({ preview }) => preview), tooMany: photos.length > free });
  await Promise.all(taken.map(({ photo, preview }) => upload(photo, preview)));
}
