import { cleanup, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { deferred } from "../../../testing/deferred";
import { server } from "../../../testing/server";
import { aTasting, aTastingAllowance, tastingHandlers } from "../tastingHandlers";
import { aWhisky } from "./byHandPage";
import { showCreate, submitButton, tile, tiles, whiskies, wishField } from "./createPage";

const suggestions = "*/api/cabinets/c1/tastings/suggested";

test.each([
  [2, ["2"], 2],
  [4, ["2", "3", "4"], 3],
  [9, ["2", "3", "4", "5", "6"], 3],
])("%i suitable Bottles give the tiles %j with %i chosen", async (count, offered, chosen) => {
  await showCreate(whiskies(count));

  expect(tiles().map((radio) => radio.getAttribute("value"))).toEqual(offered);
  expect(tile(chosen)).toBeChecked();
});

test("Off-menu, Finished and other spirits are not counted", async () => {
  await showCreate([
    ...whiskies(2),
    aWhisky("Offen", { offMenu: true }),
    aWhisky("Leer", { finished: true }),
    aWhisky("Gin", { spiritCategory: "gin" }),
  ]);

  expect(tiles()).toHaveLength(1);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the hint about all Bottles appears only when every suitable one is chosen", async () => {
  const hint = /Das sind alle passenden Whiskys/u;
  const { person } = await showCreate(whiskies(4));
  expect(screen.queryByText(hint)).not.toBeInTheDocument();

  await person.click(tile(4));

  expect(screen.getByText(hint)).toBeVisible();
});

test("the tiles form one radio group that the arrow keys walk through", async () => {
  const { person } = await showCreate();
  expect(screen.getByRole("group", { name: "Wie viele Flaschen?" })).toContainElement(tile(3));

  tile(3).focus();
  await person.keyboard("{ArrowRight}");

  expect(tile(4)).toBeChecked();
  expect(tile(4)).toHaveFocus();
});

test("a chip replaces the wish", async () => {
  const { person } = await showCreate();
  await person.type(wishField(), "Etwas Süßes");

  await person.click(screen.getByRole("button", { name: "Ohne Rauch" }));
  expect(wishField()).toHaveValue("Ohne Rauch");

  await person.click(screen.getByRole("button", { name: "Nur Schottland" }));
  expect(wishField()).toHaveValue("Nur Schottland");

  await person.click(screen.getByRole("button", { name: "Für Einsteiger" }));
  expect(wishField()).toHaveValue("Für Einsteiger");
});

test("count, people and wish go to the server, and the Tasting opens", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.suggests(aTasting(), sent));
  const { person, router } = await showCreate();

  await person.click(tile(4));
  await person.click(screen.getByRole("button", { name: "Eine Person mehr" }));
  await person.type(wishField(), "  Kein Rauch ");
  await person.click(submitButton());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/tastings/t1");
  });
  expect(sent).toEqual([{ bottleCount: 4, tasters: 5, wish: "Kein Rauch" }]);
  expect(router.history.length).toBe(1);
});

test("an empty wish is left out", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.suggests(aTasting(), sent));
  const { person } = await showCreate();

  await person.type(wishField(), "   ");
  await person.click(submitButton());

  await waitFor(() => {
    expect(sent).toEqual([{ bottleCount: 3, tasters: 4 }]);
  });
});

test("a wish over 200 characters is not sent", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.suggests(aTasting(), sent));
  const { person } = await showCreate();

  await person.click(wishField());
  await person.paste("a".repeat(201));
  await person.click(submitButton());

  expect(await screen.findByText("Der Wunsch darf höchstens 200 Zeichen lang sein.")).toBeVisible();
  expect(wishField()).toHaveFocus();
  expect(sent).toEqual([]);
});

test("tapping twice sends one request, and the button waits", async () => {
  let requests = 0;
  const answer = deferred<null>();
  server.use(
    http.post(suggestions, async () => {
      requests += 1;
      await answer.promise;
      return HttpResponse.json(aTasting(), { status: 201 });
    }),
  );
  const { person, router } = await showCreate();

  await person.dblClick(submitButton());

  const waiting = await screen.findByRole("button", { name: "Wird zusammengestellt …" });
  expect(waiting).toHaveAttribute("aria-disabled", "true");
  await person.click(waiting);
  answer.resolve(null);
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/tastings/t1");
  });
  expect(requests).toBe(1);
});

test("while a suggestion is running, a freshly opened form cannot ask for a second one", async () => {
  let requests = 0;
  server.use(
    http.post(suggestions, () => {
      requests += 1;
      return new Promise<never>(() => {});
    }),
  );
  const first = await showCreate();
  await first.person.click(submitButton());
  await waitFor(() => {
    expect(requests).toBe(1);
  });
  cleanup();

  const second = await showCreate(whiskies(4), aTastingAllowance(), first.queryClient);

  const waiting = await screen.findByRole("button", { name: "Wird zusammengestellt …" });
  await second.person.click(waiting);
  expect(requests).toBe(1);
});

test("one failed suggestion says why and can be asked again", async () => {
  server.use(tastingHandlers.refusesSuggesting("c1", "tastings.suggestion-failed", 503));
  const { person } = await showCreate();

  await person.click(submitButton());

  expect(await screen.findByRole("alert")).toHaveTextContent("Dein Kontingent bleibt unberührt.");
  expect(submitButton()).not.toHaveAttribute("aria-disabled", "true");
});

test.each([
  [8, "false"],
  [3, "true"],
])("%i remaining suggestions are shown, few: %s", async (remaining, few) => {
  await showCreate(whiskies(4), aTastingAllowance({ remaining }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  const line = await screen.findByText(`Noch ${remaining} von 10 Vorschlägen im Dezember`);
  expect(line).toHaveAttribute("data-few", few);
});

test("with the Allowance used up, choosing by hand takes the place of the button", async () => {
  await showCreate(whiskies(4), aTastingAllowance({ remaining: 0 }));

  expect(
    await screen.findByText(/Deine Tasting-Vorschläge für Dezember sind aufgebraucht – ab 1. Januar/u),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Tasting vorschlagen" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Selbst zusammenstellen" })).toHaveAttribute(
    "href",
    "/tastings/new/by-hand?cabinet=c1",
  );
  expect(screen.queryByRole("link", { name: "Lieber selbst zusammenstellen" })).not.toBeInTheDocument();
  expect(screen.queryByText(/Noch 0 von 10/u)).not.toBeInTheDocument();
});

test.each([
  ["tastings.budget-used-up", /Die Tasting-Vorschläge aller Besitzer für Dezember sind aufgebraucht/u],
  ["tastings.allowance-used-up", /Deine Tasting-Vorschläge für Dezember sind aufgebraucht/u],
])("a refusal with %s replaces the button and keeps the entries", async (code, message) => {
  server.use(tastingHandlers.refusesSuggesting("c1", code));
  const { person } = await showCreate();
  await person.click(tile(2));
  await person.click(screen.getByRole("button", { name: "Eine Person mehr" }));

  await person.click(submitButton());

  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Tasting vorschlagen" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Selbst zusammenstellen" })).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(tile(2)).toBeChecked();
  expect(screen.getByText("5")).toBeVisible();
});

test("offline, the form stays readable and nothing can be started", async () => {
  await showCreate();

  goOffline();

  expect(tile(3)).toBeChecked();
  expect(offlineStateOf(submitButton())).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Lieber selbst zusammenstellen" }))).toEqual(
    needingConnection,
  );
});

test("offline with the Allowance used up, choosing by hand waits for the connection", async () => {
  await showCreate(whiskies(4), aTastingAllowance({ remaining: 0 }));
  await screen.findByRole("link", { name: "Selbst zusammenstellen" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Selbst zusammenstellen" }))).toEqual(needingConnection);
});

test.each([
  [[], "In diesem Barschrank steht noch kein passender Whisky."],
  [[aWhisky("Ardbeg")], "In diesem Barschrank steht erst ein passender Whisky."],
])("under two suitable Bottles there is no form (%#)", async (bottles, explanation) => {
  await showCreate(bottles);

  expect(screen.getByText(explanation)).toBeVisible();
  expect(screen.getByRole("link", { name: "Flasche hinzufügen" })).toHaveAttribute("href", "/bottles/new?cabinet=c1");
  expect(tiles()).toEqual([]);
  expect(screen.queryByText(/nicht auf der Karte/u)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Selbst zusammenstellen" })).not.toBeInTheDocument();
});

test("too few because of Off-menu Whiskies: said so, and choosing by hand is offered", async () => {
  await showCreate([aWhisky("Ardbeg"), aWhisky("Offen", { offMenu: true })]);

  expect(screen.getByText(/nicht auf der Karte stehen, werden nicht vorgeschlagen/u)).toBeVisible();
  expect(screen.getByRole("link", { name: "Selbst zusammenstellen" })).toHaveAttribute(
    "href",
    "/tastings/new/by-hand?cabinet=c1",
  );
});

test("an Off-menu Whisky alone offers no choosing by hand", async () => {
  await showCreate([aWhisky("Offen", { offMenu: true })]);

  expect(screen.queryByText(/nicht auf der Karte/u)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Selbst zusammenstellen" })).not.toBeInTheDocument();
});
