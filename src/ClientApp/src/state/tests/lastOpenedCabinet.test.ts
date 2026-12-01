import { afterEach, expect, test } from "vitest";
import type { Cabinet } from "../../apiClient/generated/data-contracts";
import { cabinetToOpen, forgetOpenedCabinet, rememberOpenedCabinet } from "../lastOpenedCabinet";

const home: Cabinet = { id: "c1", name: "Zuhause" };
const office: Cabinet = { id: "c2", name: "Büro" };

afterEach(() => {
  localStorage.clear();
});

test("the Cabinet opened last is the one to open", () => {
  rememberOpenedCabinet("c1");
  rememberOpenedCabinet("c2");

  expect(cabinetToOpen([home, office])).toBe(office);
});

test("without a remembered Cabinet the first one is opened", () => {
  expect(cabinetToOpen([office, home])).toBe(office);
});

test("a remembered Cabinet the Owner no longer has gives way to the first one", () => {
  rememberOpenedCabinet("c9");

  expect(cabinetToOpen([office, home])).toBe(office);
});

test("an Owner without Cabinets has none to open", () => {
  rememberOpenedCabinet("c1");

  expect(cabinetToOpen([])).toBeUndefined();
});

test("a forgotten Cabinet is no longer the one to open", () => {
  rememberOpenedCabinet("c2");

  forgetOpenedCabinet();

  expect(cabinetToOpen([home, office])).toBe(home);
});
