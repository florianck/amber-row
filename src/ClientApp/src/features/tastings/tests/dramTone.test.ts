import { expect, test } from "vitest";
import { dramTone } from "../dramTone";

type Traits = Parameters<typeof dramTone>[0];
type Row = [string, [Traits["smoke"], Traits["richness"], Traits["alcoholByVolume"]], number];

const rows: Row[] = [
  ["gentle", ["none", "light", 40], 1],
  ["medium richness", ["none", "medium", 40], 2],
  ["no traits from 43 %", [null, null, 43], 2],
  ["no traits below 43 %", [null, null, 42.9], 1],
  ["no traits and no ABV", [null, null, null], 1],
  ["a known trait keeps 43 % gentle", ["none", null, 46], 1],
  ["a known richness keeps 43 % gentle", [null, "light", 46], 1],
  ["rich", ["none", "rich", 40], 3],
  ["a little smoke", ["light", "light", 40], 3],
  ["clear smoke", ["clear", "light", 40], 4],
  ["from 50 %", ["none", "light", 50], 4],
  ["just below 50 %", ["none", "light", 49.9], 1],
  ["no traits from 50 %", [null, null, 57.1], 4],
  ["clear smoke without ABV", ["clear", null, null], 4],
  ["clear smoke from 50 %", ["clear", "medium", 50], 5],
];

test.each(rows)("%s", (_case, [smoke, richness, alcoholByVolume], tone) => {
  expect(dramTone({ smoke, richness, alcoholByVolume })).toBe(tone);
});
