import { expect, test } from "vitest";
import { isSpiritCategory } from "../spiritCategories";

test.each(["whisky", "tequila-and-mezcal", "other"])("%s is a Spirit Category", (value) => {
  expect(isSpiritCategory(value)).toBe(true);
});

test.each(["Whisky", "beer", "", undefined, 3])("%s is not a Spirit Category", (value) => {
  expect(isSpiritCategory(value)).toBe(false);
});
