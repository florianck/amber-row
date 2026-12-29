import { useQuery } from "@tanstack/react-query";
import { bottleQueries } from "../../bottles/bottleQueries";
import type { DraftDram } from "../lineUpDraft";
import { suitableBottles } from "../suitableBottles";

export function useOfferedWhiskies(cabinetId: string, drams: DraftDram[]) {
  const { data: bottles, isError } = useQuery(bottleQueries.list(cabinetId));
  const whiskies =
    bottles && suitableBottles(bottles).byHand.filter((whisky) => !drams.some((dram) => dram.bottleId === whisky.id));
  return { whiskies, failed: bottles === undefined && isError };
}
