import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { aWhisky, showByHand } from "./byHandPage";

test("a Whisky to choose is announced with its name, its facts and that it is Off-menu, word by word", async () => {
  await showByHand([
    aWhisky("Ardbeg", { style: "Single Malt", ageInYears: 10, alcoholByVolume: 46, offMenu: true }),
    aWhisky("Balvenie"),
  ]);

  expect(
    screen.getByRole("checkbox", { name: "Ardbeg Single Malt · 10 Jahre · 46 % Nicht auf der Karte" }),
  ).toBeVisible();
  expect(screen.getByRole("checkbox", { name: "Balvenie" })).toBeVisible();
});
