import { createReducerStore } from "../../state/createReducerStore";

const store = createReducerStore((shots: Blob[], shot: Blob) => [...shots, shot], []);

export const useCameraShotCount = () => store.useSelector((shots) => shots.length);

export function keepCameraShot(shot: Blob): Blob[] {
  store.dispatch(shot);
  return store.getState();
}

export const cameraShots = () => store.getState();

export const forgetCameraShots = () => {
  store.reset();
};
