import { useCallback } from "react";
import { takeArrival } from "../suggestion";
import { takeFocus } from "./takeFocus";

export function useArrival(tastingId: string) {
  return useCallback(
    (content: HTMLElement | null) => {
      if (content !== null && takeArrival(tastingId)) {
        content.dataset["arriving"] = "";
        takeFocus(content.querySelector("h1"));
      }
    },
    [tastingId],
  );
}
