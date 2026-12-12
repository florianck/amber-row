import { createReducerStore } from "../../state/createReducerStore";
import type { CropArea } from "./cropGeometry";

interface Framing {
  position: { x: number; y: number };
  zoom: number;
  quarterTurns: number;
  straightening: number;
}

export type CropFrame = Framing & ({ status: "loading" } | { status: "framed"; area: CropArea });

export type CropFrameAction =
  | { type: "moved"; position: { x: number; y: number } }
  | { type: "zoomed"; zoom: number }
  | { type: "twisted"; rotation: number }
  | { type: "straightened"; degrees: number }
  | { type: "turned" }
  | { type: "framed"; area: CropArea };

const quarterTurn = 90;
const turnsInACircle = 4;

const wholeTurns = (quarterTurns: number) => ((quarterTurns % turnsInACircle) + turnsInACircle) % turnsInACircle;

export const rotationOf = (frame: CropFrame): number => frame.quarterTurns * quarterTurn + frame.straightening;

export function cropFrame(frame: CropFrame, action: CropFrameAction): CropFrame {
  switch (action.type) {
    case "moved":
      return { ...frame, position: action.position };
    case "zoomed":
      return { ...frame, zoom: action.zoom };
    case "twisted": {
      const nearestQuarter = Math.round(action.rotation / quarterTurn);
      return {
        ...frame,
        quarterTurns: wholeTurns(nearestQuarter),
        straightening: action.rotation - nearestQuarter * quarterTurn,
      };
    }
    case "straightened":
      return { ...frame, straightening: action.degrees };
    case "turned":
      return { ...frame, quarterTurns: wholeTurns(frame.quarterTurns + 1) };
    case "framed":
      return { ...frame, status: "framed", area: action.area };
  }
}

const unframed: CropFrame = { status: "loading", position: { x: 0, y: 0 }, zoom: 1, quarterTurns: 0, straightening: 0 };

const store = createReducerStore(cropFrame, unframed);

export const useCropFrame = () => store.useSelector((frame) => frame);

export const changeCropFrame = store.dispatch;

export const forgetCropFrame = store.reset;
