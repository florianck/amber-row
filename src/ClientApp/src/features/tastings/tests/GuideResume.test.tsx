import { screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { server } from "../../../testing/server";
import { lastShownDram, rememberShownDram } from "../../../state/lastShownDram";
import { tastingHandlers } from "../tastingHandlers";
import { aWakeLock } from "./fakeWakeLock";
import { anEvening, heading, openAt, overview, showGuide } from "./guidePage";

function denied(): never {
  throw new DOMException("denied", "SecurityError");
}

afterEach(() => {
  localStorage.clear();
});

async function showOverview(tasting = anEvening()) {
  server.use(tastingHandlers.detail(tasting));
  const shown = openAt("/tastings/t1");
  await overview();
  return shown;
}

test("the screen stays awake in the guide only", async () => {
  const { request, sentinels } = aWakeLock();
  const { person } = await showOverview();
  expect(request).not.toHaveBeenCalled();

  await person.click(screen.getByRole("link", { name: "Tasting starten" }));
  await screen.findByRole("link", { name: "Weiter zu Probe 2" });
  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));
  await screen.findByRole("link", { name: "Weiter zu Probe 3" });

  expect(request).toHaveBeenCalledOnce();
  expect(sentinels[0]?.release).not.toHaveBeenCalled();
  await person.click(screen.getByRole("link", { name: "Tasting verlassen" }));
  await overview();
  await waitFor(() => {
    expect(sentinels[0]?.release).toHaveBeenCalledOnce();
  });
});

test("after leaving, the Tasting offers to go on at the Dram shown last", async () => {
  const { person, router } = await showGuide("?dram=2");

  await person.click(screen.getByRole("link", { name: "Tasting verlassen" }));
  await overview();

  expect(screen.queryByRole("link", { name: "Tasting starten" })).not.toBeInTheDocument();
  await person.click(screen.getByRole("link", { name: "Weiter bei Probe 2" }));
  await screen.findByRole("link", { name: "Weiter zu Probe 3" });
  expect(heading()).toHaveAccessibleName("Probe 2 von 3: Aberlour 16");
  expect(router.state.location.search).toEqual({ dram: 2 });
});

test("each step on is remembered", async () => {
  const { person } = await showGuide("?dram=1");
  expect(lastShownDram("t1")).toBe(1);

  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));

  await vi.waitFor(() => {
    expect(lastShownDram("t1")).toBe(2);
  });
});

test("the guide reads its step from the address alone", async () => {
  rememberShownDram("t1", 3);

  await showGuide("");

  expect(heading()).toHaveAccessibleName("Probe 1 von 3: Glenfiddich 12");
});

test("a step beyond a shortened Line-up leads to its last Dram", async () => {
  rememberShownDram("t1", 5);

  await showOverview();

  expect(screen.getByRole("link", { name: "Weiter bei Probe 3" })).toHaveAttribute("href", "/tastings/t1/guide?dram=3");
});

test("another Tasting's step is not offered here", async () => {
  rememberShownDram("t2", 2);

  await showOverview();

  expect(screen.getByRole("link", { name: "Tasting starten" })).toBeVisible();
});

test("a Completed Tasting is neither resumed nor remembered", async () => {
  rememberShownDram("t2", 2);
  const completed = anEvening({ completedAt: "2026-05-01T20:00:00Z" });

  await showGuide("?dram=3", completed);

  expect(lastShownDram("t2")).toBe(2);
});

test("the guide works where storage is unavailable", async () => {
  const spies = [
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied),
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied),
  ];
  const { person } = await showGuide("?dram=2");

  await person.click(screen.getByRole("link", { name: "Tasting verlassen" }));
  await overview();

  expect(screen.getByRole("link", { name: "Tasting starten" })).toBeVisible();
  for (const spy of spies) {
    spy.mockRestore();
  }
});
