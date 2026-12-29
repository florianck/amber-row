import type { Dram, NewLineUpEntry } from "../../apiClient/generated/data-contracts";
import { fewestDrams, mostDrams } from "./lib/WhiskyChoice";

export type ChosenBottle = Pick<Dram, "name" | "style" | "ageInYears" | "alcoholByVolume" | "photoUrl"> & {
  bottleId: string;
};

type NewDraftDram = ChosenBottle & { id: string; available: true; isNew: true };

export type DraftDram = Dram | NewDraftDram;

export interface LineUpState {
  saved: Dram[];
  drams: DraftDram[];
}

export type LineUpChange =
  | { type: "moved"; id: string; by: -1 | 1 }
  | { type: "removed"; id: string }
  | { type: "swapped"; id: string; bottle: ChosenBottle }
  | { type: "added"; bottle: ChosenBottle };

function dramFor(saved: Dram[], bottle: ChosenBottle): DraftDram {
  return (
    saved.find((dram) => dram.bottleId === bottle.bottleId) ?? {
      ...bottle,
      id: `bottle:${bottle.bottleId}`,
      available: true,
      isNew: true,
    }
  );
}

function moved(drams: DraftDram[], id: string, by: -1 | 1): DraftDram[] {
  const from = drams.findIndex((dram) => dram.id === id);
  const dram = drams[from];
  const neighbour = drams[from + by];
  if (dram === undefined || neighbour === undefined) {
    return drams;
  }
  return drams.with(from, neighbour).with(from + by, dram);
}

function changed({ saved, drams }: LineUpState, change: LineUpChange): DraftDram[] {
  if (change.type === "moved") {
    return moved(drams, change.id, change.by);
  }
  if (change.type === "removed") {
    return drams.length > fewestDrams ? drams.filter((dram) => dram.id !== change.id) : drams;
  }
  if (drams.some((dram) => dram.bottleId === change.bottle.bottleId)) {
    return drams;
  }
  if (change.type === "swapped") {
    return drams.map((dram) => (dram.id === change.id ? dramFor(saved, change.bottle) : dram));
  }
  return drams.length < mostDrams ? [...drams, dramFor(saved, change.bottle)] : drams;
}

export function lineUpDraft(state: LineUpState, change: LineUpChange): LineUpState {
  return { saved: state.saved, drams: changed(state, change) };
}

export function isChanged({ saved, drams }: LineUpState): boolean {
  return saved.length !== drams.length || saved.some((dram, index) => dram.id !== drams[index]?.id);
}

export function newLineUp(drams: DraftDram[]): NewLineUpEntry[] {
  return drams.map((dram) => ("isNew" in dram ? { bottleId: dram.bottleId } : { dramId: dram.id }));
}
