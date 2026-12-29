import { expect, test } from "vitest";
import { aListedBottle } from "../../bottles/bottleHandlers";
import { suitableBottles } from "../suitableBottles";

const bottles = [
  aListedBottle({ id: "off", offMenu: true, onMenu: false }),
  aListedBottle({ id: "one", spiritCategory: "whisky" }),
  aListedBottle({ id: "rum", spiritCategory: "rum" }),
  aListedBottle({ id: "empty", spiritCategory: "whisky", finished: true, onMenu: false }),
  aListedBottle({ id: "two", spiritCategory: "whisky" }),
].map((bottle) => (bottle.id === "off" ? { ...bottle, spiritCategory: "whisky" as const } : bottle));

const ids = (chosen: { id: string }[]) => chosen.map((bottle) => bottle.id);

test("Claude is only offered Whiskies on the Menu", () => {
  expect(ids(suitableBottles(bottles).forSuggestion)).toEqual(["one", "two"]);
});

test("by hand, every Whisky that is not Finished is offered, the Off-menu ones last", () => {
  expect(ids(suitableBottles(bottles).byHand)).toEqual(["one", "two", "off"]);
});
