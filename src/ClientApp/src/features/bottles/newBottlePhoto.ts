import { createReducerStore } from "../../state/createReducerStore";
import { type ProblemMessage, problemMessage } from "./lib/messages";
import { storePhoto } from "./lib/storePhoto";

export type NewBottlePhoto =
  | { status: "none" }
  | { status: "uploading"; preview: string }
  | { status: "stored"; preview: string; key: string }
  | { status: "refused"; preview: string; problem: ProblemMessage };

type NewBottlePhotoAction =
  | { type: "picked"; preview: string }
  | { type: "stored"; preview: string; key: string }
  | { type: "refused"; preview: string; problem: ProblemMessage };

function newBottlePhoto(state: NewBottlePhoto, action: NewBottlePhotoAction): NewBottlePhoto {
  if (action.type === "picked") {
    return { status: "uploading", preview: action.preview };
  }
  if (state.status !== "uploading" || state.preview !== action.preview) {
    return state;
  }
  return action.type === "stored"
    ? { status: "stored", preview: action.preview, key: action.key }
    : { status: "refused", preview: action.preview, problem: action.problem };
}

const nothingTaken: NewBottlePhoto = { status: "none" };

const store = createReducerStore(newBottlePhoto, nothingTaken);

export const useNewBottlePhoto = () => store.useSelector((photo) => photo);

export function storedNewBottlePhoto(): string | null {
  const photo = store.getState();
  return photo.status === "stored" ? photo.key : null;
}

export function storedNewBottlePhotos(): { photos: string[]; mainPhoto: string | null } {
  const key = storedNewBottlePhoto();
  return { photos: key === null ? [] : [key], mainPhoto: key };
}

export function watchNewBottlePhoto(listener: (photo: NewBottlePhoto) => void): () => void {
  listener(store.getState());
  return store.subscribe(listener);
}

function releasePreview(): void {
  const photo = store.getState();
  if (photo.status !== "none") {
    URL.revokeObjectURL(photo.preview);
  }
}

export const forgetNewBottlePhoto = () => {
  releasePreview();
  store.reset();
};

export async function takeNewBottlePhoto(photo: Blob): Promise<void> {
  const preview = URL.createObjectURL(photo);
  releasePreview();
  store.dispatch({ type: "picked", preview });
  try {
    store.dispatch({ type: "stored", preview, key: await storePhoto(photo) });
  } catch (error) {
    store.dispatch({ type: "refused", preview, problem: problemMessage(error) });
  }
}
