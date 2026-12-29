import { describe, expect, test } from "vitest";
import { aDram } from "../tastingHandlers";
import { type ChosenBottle, type LineUpState, isChanged, lineUpDraft, newLineUp } from "../lineUpDraft";

const drams = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    aDram({ id: `d${index + 1}`, bottleId: `b${index + 1}`, name: `Whisky ${index + 1}` }),
  );

const draftOf = (count: number): LineUpState => ({ saved: drams(count), drams: drams(count) });

const bottle = (bottleId: string): ChosenBottle => ({
  bottleId,
  name: `Bottle ${bottleId}`,
  style: null,
  ageInYears: null,
  alcoholByVolume: null,
  photoUrl: null,
});

const ids = (state: LineUpState) => state.drams.map((dram) => dram.id);

test("a moved Dram changes places with its neighbour", () => {
  const down = lineUpDraft(draftOf(3), { type: "moved", id: "d1", by: 1 });
  expect(ids(down)).toEqual(["d2", "d1", "d3"]);
  expect(ids(lineUpDraft(down, { type: "moved", id: "d3", by: -1 }))).toEqual(["d2", "d3", "d1"]);
});

test.each([
  { id: "d1", by: -1 as const },
  { id: "d3", by: 1 as const },
  { id: "unknown", by: 1 as const },
])("$id cannot move by $by", ({ id, by }) => {
  expect(ids(lineUpDraft(draftOf(3), { type: "moved", id, by }))).toEqual(["d1", "d2", "d3"]);
});

describe("the limits of two and six Drams", () => {
  test("a Dram is removed down to two and no further", () => {
    const two = lineUpDraft(draftOf(3), { type: "removed", id: "d2" });
    expect(ids(two)).toEqual(["d1", "d3"]);
    expect(ids(lineUpDraft(two, { type: "removed", id: "d1" }))).toEqual(["d1", "d3"]);
  });

  test("a Bottle is added up to six and no further", () => {
    const six = lineUpDraft(draftOf(5), { type: "added", bottle: bottle("b9") });
    expect(ids(six)).toHaveLength(6);
    expect(six.drams.at(-1)?.name).toBe("Bottle b9");
    expect(lineUpDraft(six, { type: "added", bottle: bottle("b8") })).toEqual(six);
  });

  test("a Bottle already in the Line-up is neither added nor swapped in", () => {
    const state = draftOf(3);
    expect(lineUpDraft(state, { type: "added", bottle: bottle("b2") })).toEqual(state);
    expect(lineUpDraft(state, { type: "swapped", id: "d1", bottle: bottle("b2") })).toEqual(state);
  });
});

test("a swapped Bottle keeps the position and undoing the swap restores the Dram", () => {
  const swapped = lineUpDraft(draftOf(3), { type: "swapped", id: "d2", bottle: bottle("b9") });
  expect(swapped.drams.map((dram) => dram.name)).toEqual(["Whisky 1", "Bottle b9", "Whisky 3"]);
  expect(isChanged(swapped)).toBe(true);

  const undone = lineUpDraft(swapped, { type: "swapped", id: "bottle:b9", bottle: bottle("b2") });
  expect(undone.drams).toEqual(drams(3));
  expect(isChanged(undone)).toBe(false);
});

test("a removed Dram that is added again is the saved one", () => {
  const removed = lineUpDraft(draftOf(3), { type: "removed", id: "d3" });
  expect(lineUpDraft(removed, { type: "added", bottle: bottle("b3") }).drams).toEqual(drams(3));
});

test("kept Drams are sent by their id and new ones by their Bottle", () => {
  const swapped = lineUpDraft(draftOf(2), { type: "swapped", id: "d1", bottle: bottle("b9") });
  expect(newLineUp(swapped.drams)).toEqual([{ bottleId: "b9" }, { dramId: "d2" }]);
});
