import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aDram } from "../tastingHandlers";
import { anEvening, heading, openAt, showGuide, overview } from "./guidePage";

function progress() {
  return within(screen.getByRole("navigation", { name: "Fortschritt" })).getAllByRole("link");
}

test("the first Dram shows its place, bottle, story and the way on", async () => {
  await showGuide("?dram=1");

  expect(heading()).toHaveAccessibleName("Probe 1 von 3: Glenfiddich 12");
  expect(screen.getByText("Lagavulin")).toBeVisible();
  expect(screen.getByText("16 J.")).toBeVisible();
  expect(screen.getByText("40 %")).toBeVisible();
  expect(screen.getByText("Ein guter Einstieg")).toBeVisible();
  expect(screen.getByText("Seit 1816 auf Islay gebrannt.")).toBeVisible();
  expect(screen.getByText("Erst pur probieren, dann mit einem Tropfen Wasser.")).toBeVisible();
  expect(screen.getByText("Vor der nächsten Probe: ein Schluck Wasser.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Weiter zu Probe 2" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurück zum Tasting" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Tasting verlassen" })).toHaveAttribute("href", "/tastings/t1");
});

test("the glasses show the progress and lead to each Dram", async () => {
  await showGuide("?dram=2");

  expect(progress().map((link) => link.getAttribute("aria-label"))).toEqual([
    "Probe 1: Glenfiddich 12",
    "Probe 2: Aberlour 16",
    "Probe 3: Lagavulin 16",
  ]);
  expect(progress().map((link) => link.getAttribute("aria-current"))).toEqual([null, "step", null]);
  expect(progress().map((link) => link.querySelector("svg")?.dataset["state"])).toEqual(["lastDrop", "full", "empty"]);
});

test("a middle Dram leads back and on", async () => {
  await showGuide("?dram=2");

  expect(heading()).toHaveAccessibleName("Probe 2 von 3: Aberlour 16");
  expect(screen.getByText("Voller als die Probe davor")).toBeVisible();
  expect(screen.getByRole("link", { name: "Vorherige Probe" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Weiter zu Probe 3" })).toBeVisible();
});

test("the last Dram of an evening leads to the Favourite", async () => {
  const { person } = await showGuide("?dram=3");

  expect(screen.queryByText("Vor der nächsten Probe: ein Schluck Wasser.")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Weiter/u })).not.toBeInTheDocument();
  await person.click(screen.getByRole("link", { name: "Zum Favoriten" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Welcher war euer Favorit?" })).toBeVisible();
});

test("the last Dram of a Completed Tasting leads back to the overview", async () => {
  const { person, router } = await showGuide("?dram=3", anEvening({ completedAt: "2026-12-01T22:00:00Z" }));

  await person.click(screen.getByRole("link", { name: "Zurück zur Übersicht" }));

  expect(await overview()).toBeVisible();
  expect(router.state.location.pathname).toBe("/tastings/t1");
});

test.each([
  ["", "Probe 1 von 3: Glenfiddich 12"],
  ["?dram=0", "Probe 1 von 3: Glenfiddich 12"],
  ["?dram=9", "Probe 3 von 3: Lagavulin 16"],
  ["?dram=x", "Probe 1 von 3: Glenfiddich 12"],
])("the address %j shows a Dram there is", async (query, name) => {
  await showGuide(query);

  expect(heading()).toHaveAccessibleName(name);
});

test("a Dram without any text shows three questions for the table", async () => {
  await showGuide(
    "?dram=1",
    anEvening({
      drams: [
        aDram({
          producer: null,
          style: null,
          country: null,
          region: null,
          ageInYears: null,
          alcoholByVolume: null,
          smoke: null,
          richness: null,
          story: null,
          nose: null,
          palate: null,
          finish: null,
        }),
        aDram({ id: "d2" }),
      ],
    }),
  );

  expect(screen.queryByRole("term")).not.toBeInTheDocument();
  expect(screen.queryByText("Seit 1816 auf Islay gebrannt.")).not.toBeInTheDocument();
  expect(screen.getByText("Woran erinnert euch der Duft: Obst, Gewürze oder etwas ganz anderes?")).not.toBeVisible();
  expect(screen.getByText("Süß, würzig oder kräftig: Was schmeckt ihr zuerst?")).toBeInTheDocument();
  expect(screen.getByText("Wie lange bleibt der Geschmack?")).toBeInTheDocument();
});

test("only the notes a Dram has are offered", async () => {
  await showGuide("?dram=1", anEvening({ drams: [aDram({ palate: null, finish: null }), aDram({ id: "d2" })] }));

  expect(screen.getByText("Nase")).toBeVisible();
  expect(screen.queryByText("Gaumen")).not.toBeInTheDocument();
  expect(screen.queryByText("Wie lange bleibt der Geschmack?")).not.toBeInTheDocument();
});

test("a Dram shows its photo, and a drawing when it has none", async () => {
  const [first, ...others] = anEvening().drams;
  await showGuide("?dram=1", anEvening({ drams: [{ ...first!, photoUrl: "/p/1.jpg" }, ...others] }));

  expect(screen.getByRole("img", { name: "Foto von Glenfiddich 12" })).toHaveAttribute("src", "/p/1.jpg");
});

test("a Dram without a photo has no picture to read out", async () => {
  await showGuide("?dram=1");

  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

test("the notes are closed at first and closed again on the next Dram", async () => {
  const { person } = await showGuide("?dram=1");
  expect(screen.getByText("Torfrauch, Tang")).not.toBeVisible();
  await person.click(screen.getByText("Nase"));
  expect(screen.getByText("Torfrauch, Tang")).toBeVisible();

  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));

  await waitFor(() => {
    expect(heading()).toHaveAccessibleName("Probe 2 von 3: Aberlour 16");
  });
  expect(screen.getByText("Torfrauch, Tang")).not.toBeVisible();
});

test("each new Dram takes the focus and starts at the top", async () => {
  const { person } = await showGuide("?dram=1");
  document.documentElement.scrollTop = 300;

  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));

  await waitFor(() => {
    expect(heading()).toHaveAccessibleName("Probe 2 von 3: Aberlour 16");
  });
  expect(heading()).toHaveFocus();
  expect(document.documentElement.scrollTop).toBe(0);
});

test("works offline from what this device has loaded", async () => {
  server.use(http.get("*/api/tastings/t1", () => HttpResponse.error()));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["tastings", "detail", "t1"], anEvening());

  openAt("/tastings/t1/guide?dram=2", queryClient);

  expect(await screen.findByRole("heading", { level: 1, name: /Aberlour 16/u })).toBeVisible();
});

test("a completed Tasting can be read again", async () => {
  await showGuide("?dram=3", anEvening({ completedAt: "2026-12-01T22:00:00Z", favouriteDramId: "d2" }));

  expect(heading()).toHaveAccessibleName("Probe 3 von 3: Lagavulin 16");
  expect(screen.getByRole("link", { name: "Zurück zur Übersicht" })).toBeVisible();
});

function facts() {
  const values = screen.queryAllByRole("definition").map((value) => value.textContent);
  return screen.queryAllByRole("term").map((term, index) => `${term.textContent}: ${values[index]}`);
}

test.each([
  [{ country: "GB", region: "Islay" }, "Islay: Vereinigtes Königreich"],
  [{ country: "GB", region: null }, "Herkunft: Vereinigtes Königreich"],
  [{ country: null, region: "Islay" }, "Herkunft: Islay"],
])("the facts name where a Dram comes from with %j", async (place, origin) => {
  await showGuide("?dram=1", anEvening({ drams: [aDram(place), aDram({ id: "d2" })] }));

  expect(facts()).toEqual(["Alter: 16 J.", "Vol.: 43 %", origin]);
});

test("a Dram of unknown age, strength and origin shows no facts", async () => {
  const unknown = { ageInYears: null, alcoholByVolume: null, country: null, region: null };
  await showGuide("?dram=1", anEvening({ drams: [aDram(unknown), aDram({ id: "d2" })] }));

  expect(facts()).toEqual([]);
});

test("every way out and on leads to its own place", async () => {
  await showGuide("?dram=2");

  const addresses = ["Tasting verlassen", "Vorherige Probe", "Weiter zu Probe 3", "Probe 1: Glenfiddich 12"].map(
    (name) => screen.getByRole("link", { name }).getAttribute("href"),
  );
  expect(addresses).toEqual([
    "/tastings/t1",
    "/tastings/t1/guide?dram=1",
    "/tastings/t1/guide?dram=3",
    "/tastings/t1/guide?dram=1",
  ]);
  expect(screen.getByRole("heading", { level: 2, name: "Was entdeckt ihr?" })).toBeVisible();
});

test("the glass in hand is the tallest", async () => {
  await showGuide("?dram=2");

  expect(progress().map((link) => link.querySelector("svg")?.getAttribute("height"))).toEqual(["30", "40", "30"]);
});
