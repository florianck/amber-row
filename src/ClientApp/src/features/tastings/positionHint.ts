import type { Dram } from "../../apiClient/generated/data-contracts";

type Traits = Pick<Dram, "smoke" | "richness" | "alcoholByVolume">;

const smokeRanks = { none: 0, light: 1, clear: 2 } as const;
const richnessRanks = { light: 0, medium: 1, rich: 2 } as const;

function isOpener({ smoke, richness, alcoholByVolume }: Traits) {
  return smoke !== null && smoke !== "clear" && richness !== null && alcoholByVolume !== null && alcoholByVolume < 50;
}

function finaleHint({ smoke, alcoholByVolume }: Traits) {
  if (smoke === "clear") {
    return "hint.smokyFinale";
  }
  return (alcoholByVolume ?? 0) >= 50 ? "hint.strongFinale" : undefined;
}

function hasMoreSmoke(current: Traits, previous: Traits) {
  return current.smoke !== null && previous.smoke !== null && smokeRanks[current.smoke] > smokeRanks[previous.smoke];
}

function isRicher(current: Traits, previous: Traits) {
  return (
    current.richness !== null &&
    previous.richness !== null &&
    richnessRanks[current.richness] > richnessRanks[previous.richness]
  );
}

function isStronger(current: Traits, previous: Traits) {
  if (current.alcoholByVolume === null || previous.alcoholByVolume === null) {
    return false;
  }
  return Math.round((current.alcoholByVolume - previous.alcoholByVolume) * 10) >= 30;
}

function stepUpHint(current: Traits, previous: Traits) {
  if (hasMoreSmoke(current, previous)) {
    return "hint.smokeArrives";
  }
  if (isRicher(current, previous)) {
    return "hint.richer";
  }
  return isStronger(current, previous) ? "hint.stronger" : undefined;
}

export function positionHint(lineUp: readonly Traits[], index: number) {
  const current = lineUp[index];
  if (current === undefined) {
    return;
  }
  const previous = lineUp[index - 1];
  if (previous === undefined && isOpener(current)) {
    return "hint.opener";
  }
  const finale = index === lineUp.length - 1 ? finaleHint(current) : undefined;
  const stepUp = previous === undefined ? undefined : stepUpHint(current, previous);
  return finale ?? stepUp ?? (current.smoke === "clear" ? "hint.smoky" : undefined);
}
