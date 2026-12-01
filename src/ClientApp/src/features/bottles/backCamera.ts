import { createReducerStore } from "../../state/createReducerStore";

export type BackCamera = { status: "available" } | { status: "unavailable" };

type BackCameraAction = { type: "refused" };

export function backCamera(_: BackCamera, action: BackCameraAction): BackCamera {
  switch (action.type) {
    case "refused": {
      return { status: "unavailable" };
    }
  }
}

const store = createReducerStore(backCamera, { status: "available" });

const constraints: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
};

// Browsers offer the camera only in a secure context; elsewhere navigator.mediaDevices is missing.
const offeredByTheBrowser = () => "mediaDevices" in navigator;

export const useBackCameraAvailable = () =>
  store.useSelector((camera) => camera.status === "available") && offeredByTheBrowser();

function stop(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function showBackCamera(video: HTMLVideoElement): () => void {
  let left = false;
  const opening = navigator.mediaDevices.getUserMedia(constraints).then(
    (stream) => {
      if (left) {
        stop(stream);
        return null;
      }
      video.srcObject = stream;
      return stream;
    },
    () => {
      if (!left) {
        store.dispatch({ type: "refused" });
      }
      return null;
    },
  );
  return () => {
    left = true;
    void opening.then((stream) => {
      if (stream !== null) {
        stop(stream);
      }
      return stream;
    });
  };
}

export const forgetBackCamera = () => {
  store.reset();
};
