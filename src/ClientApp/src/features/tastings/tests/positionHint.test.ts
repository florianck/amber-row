import { expect, test } from "vitest";
import { positionHint } from "../positionHint";
import texts from "../tastings.de.json";

type Traits = Parameters<typeof positionHint>[0][number];

function dram(traits: Partial<Traits> = {}): Traits {
  return { smoke: "none", richness: "light", alcoholByVolume: 40, ...traits };
}

const unknown: Traits = { smoke: null, richness: null, alcoholByVolume: null };
const smoky = dram({ smoke: "clear" });

function hintInTheMiddle(previous: Traits, current: Traits) {
  return positionHint([previous, current, dram()], 1);
}

test.each([
  ["a gentle first Dram opens", { lineUp: [dram(), dram()], index: 0 }, "hint.opener"],
  ["a smoky last Dram is the finale", { lineUp: [dram(), smoky], index: 1 }, "hint.smokyFinale"],
  [
    "a smoky finale counts before a strong one",
    { lineUp: [dram(), dram({ smoke: "clear", alcoholByVolume: 58 })], index: 1 },
    "hint.smokyFinale",
  ],
  [
    "a last Dram from 50 % is the finale",
    { lineUp: [dram(), dram({ alcoholByVolume: 50 })], index: 1 },
    "hint.strongFinale",
  ],
  [
    "a strong finale counts before arriving smoke",
    { lineUp: [dram(), dram({ smoke: "light", alcoholByVolume: 50 })], index: 1 },
    "hint.strongFinale",
  ],
  ["a smoky first Dram of two is no opener", { lineUp: [smoky, dram()], index: 0 }, "hint.smoky"],
  ["a strong first Dram has no hint", { lineUp: [dram({ alcoholByVolume: 50 }), dram()], index: 0 }, undefined],
  ["an unremarkable last Dram has no hint", { lineUp: [dram(), dram()], index: 1 }, undefined],
])("%s", (_case, { lineUp, index }, hint) => {
  expect(positionHint(lineUp, index)).toBe(hint);
});

test.each([
  ["more smoke than before", [dram(), dram({ smoke: "light" })], "hint.smokeArrives"],
  ["smoke counts before richness", [dram(), dram({ smoke: "clear", richness: "rich" })], "hint.smokeArrives"],
  ["richer than before", [dram(), dram({ richness: "medium" })], "hint.richer"],
  ["richness counts before strength", [dram(), dram({ richness: "rich", alcoholByVolume: 46 })], "hint.richer"],
  ["3 points stronger", [dram(), dram({ alcoholByVolume: 43 })], "hint.stronger"],
  [
    "3 points stronger despite rounding",
    [dram({ alcoholByVolume: 40.3 }), dram({ alcoholByVolume: 43.3 })],
    "hint.stronger",
  ],
  ["less than 3 points stronger", [dram(), dram({ alcoholByVolume: 42.9 })], undefined],
  ["as smoky as before", [smoky, smoky], "hint.smoky"],
  ["strength counts before plain smoke", [smoky, dram({ smoke: "clear", alcoholByVolume: 46 })], "hint.stronger"],
  ["less smoke and lighter", [dram({ smoke: "light", richness: "rich" }), dram()], undefined],
  [
    "unknown before: smoke cannot be compared",
    [unknown, dram({ smoke: "light", richness: "rich", alcoholByVolume: 46 })],
    undefined,
  ],
  ["unknown now: nothing to say", [dram(), unknown], undefined],
] as [string, [Traits, Traits], string | undefined][])("%s", (_case, [previous, current], hint) => {
  expect(hintInTheMiddle(previous, current)).toBe(hint);
});

test.each(["smoke", "richness", "alcoholByVolume"] as const)("without %s a first Dram is no opener", (trait) => {
  expect(positionHint([dram({ [trait]: null }), dram()], 0)).toBeUndefined();
});

test("a moved Dram changes its hint", () => {
  const rich = dram({ richness: "rich" });
  const gentle = dram();

  expect(positionHint([gentle, rich], 1)).toBe("hint.richer");
  expect(positionHint([rich, gentle], 0)).toBe("hint.opener");
  expect(positionHint([rich, gentle], 1)).toBeUndefined();
});

test("no hint claims a colour or a Dram without smoke", () => {
  expect(Object.values(texts.hint).join(" ")).not.toMatch(/ohne rauch|unbekannt|farbe|golden|bernstein/iu);
});

test("a position the Line-up does not have gets no hint", () => {
  expect(positionHint([dram(), dram()], 2)).toBeUndefined();
});
