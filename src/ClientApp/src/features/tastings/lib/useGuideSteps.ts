import { useRouter, useRouterState } from "@tanstack/react-router";
import type { MouseEvent } from "react";

declare module "@tanstack/react-router" {
  interface HistoryState {
    guideDepth?: number | undefined;
    guideFrom?: number | undefined;
  }
}

export const guideStart = { guideDepth: 1 };

export function useGuideSteps(dram: number) {
  const { history } = useRouter();
  const depth = useRouterState({ select: (state) => state.location.state.guideDepth });
  const from = useRouterState({ select: (state) => state.location.state.guideFrom });
  const walk = (steps: number | undefined) => (event: MouseEvent) => {
    if (steps !== undefined) {
      event.preventDefault();
      history.go(-steps);
    }
  };
  return {
    stepTo: (target: number) =>
      target === dram
        ? { replace: true, state: { guideDepth: depth, guideFrom: from } }
        : { state: { guideDepth: depth === undefined ? undefined : depth + 1, guideFrom: dram } },
    previous: {
      replace: true,
      state: { guideDepth: depth },
      onClick: walk(from === dram - 1 ? 1 : undefined),
    },
    leave: { replace: true, onClick: walk(depth) },
  };
}

export type GuideSteps = ReturnType<typeof useGuideSteps>;
