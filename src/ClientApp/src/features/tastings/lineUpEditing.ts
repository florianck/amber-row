import type { Tasting } from "../../apiClient/generated/data-contracts";
import { createReducerStore } from "../../state/createReducerStore";
import { type DraftDram, type LineUpChange, type LineUpState, isChanged, lineUpDraft } from "./lineUpDraft";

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
  change: LineUpChange;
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
  const concerned = (dram: DraftDram) =>
    "bottle" in change ? dram.bottleId === change.bottle.bottleId : dram.id === change.id;
  const place = after.drams.findIndex(concerned);
  const dram = after.drams[place] ?? before.drams.find(concerned);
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
