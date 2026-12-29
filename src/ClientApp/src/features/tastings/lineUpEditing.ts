import type { Tasting } from "../../apiClient/generated/data-contracts";
import { createReducerStore } from "../../state/createReducerStore";
import { type LineUpChange, type LineUpState, isChanged, lineUpDraft } from "./lineUpDraft";

export interface Announcement {
  key: "lineUp.moved" | "lineUp.removed";
  values: { name: string; number: number; total: number };
}

interface Editing {
  draft: (LineUpState & { tastingId: string }) | null;
  announcement: Announcement | null;
}

interface Edit {
  tasting: Tasting;
  change: LineUpChange & { id: string };
}

const untouched: Editing = { draft: null, announcement: null };

function editing({ draft }: Editing, made: Edit | "dropped"): Editing {
  if (made === "dropped") {
    return untouched;
  }
  const { tasting, change } = made;
  const before =
    draft?.tastingId === tasting.id ? draft : { tastingId: tasting.id, saved: tasting.drams, drams: tasting.drams };
  const after = { ...before, ...lineUpDraft(before, change) };
  const place = after.drams.findIndex((dram) => dram.id === change.id);
  const dram = after.drams[place] ?? before.drams.find(({ id }) => id === change.id);
  return {
    draft: isChanged(after) ? after : null,
    announcement:
      dram === undefined
        ? null
        : {
            key: change.type === "removed" ? "lineUp.removed" : "lineUp.moved",
            values: { name: dram.name, number: place + 1, total: after.drams.length },
          },
  };
}

const store = createReducerStore(editing, untouched);

export function useLineUpEditing(tasting: Tasting) {
  const { draft, announcement } = store.useSelector((state) => state);
  const own = draft?.tastingId === tasting.id ? draft : null;
  return { drams: own?.drams ?? tasting.drams, changed: own !== null, announcement };
}

export function edit(tasting: Tasting, change: Edit["change"]): void {
  store.dispatch({ tasting, change });
}

export function dropDraft(): void {
  store.dispatch("dropped");
}

export function dropDraftOnLeaving(): () => void {
  return dropDraft;
}
