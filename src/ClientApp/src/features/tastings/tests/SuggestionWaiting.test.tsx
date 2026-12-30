import { cleanup, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { deferred } from "../../../testing/deferred";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../../bottles/bottleHandlers";
import { aTasting, aTastingAllowance, tastingHandlers } from "../tastingHandlers";
import { tastingQueries } from "../tastingQueries";
import { openCreate, showCreate, submitButton, tile, tiles, whiskies, wishField } from "./createPage";

const suggestions = "*/api/cabinets/c1/tastings/suggested";

const waitingHeading = () =>
  screen.findByRole("heading", {
    level: 1,
    name: "Dein Abend wird zusammengestellt …",
  });

function answering() {
  const answer = deferred<Response>();
  const requests: unknown[] = [];
  server.use(
    http.post(suggestions, async ({ request }) => {
      requests.push(await request.json());
      return answer.promise;
    }),
  );
  const succeed = () => {
    answer.resolve(HttpResponse.json(aTasting(), { status: 201 }));
  };
  return { answer, requests, succeed };
}

test("waiting shows a glass per Bottle, the four tips and one status, with the focus on the heading", async () => {
  answering();
  const { person } = await showCreate();
  await person.click(tile(4));

  await person.click(submitButton());

  expect(await waitingHeading()).toHaveFocus();
  expect(document.querySelectorAll('[data-state="filling"]')).toHaveLength(4);
  expect(screen.getAllByRole("listitem").map((tip) => tip.textContent)).toEqual([
    "Stell schon mal Wasser auf den Tisch.",
    "Such die Gläser zusammen. Am besten bauchige, die oben enger werden.",
    "Etwas Brot dazu neutralisiert den Gaumen.",
    "Haben alle schon etwas gegessen?",
  ]);
  expect(screen.getByRole("status")).toHaveTextContent("Meist dauert das nur wenige Sekunden.");
  expect(
    screen.getByText("Falls der Bildschirm ausgeht, schau danach in der Liste nach deinem Tasting."),
  ).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.queryByText(/%/u)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Zurück zu den Tastings" })).toBeVisible();
});

test("returning during the call shows waiting, asks nothing again and opens the Tasting", async () => {
  const { requests, succeed } = answering();
  const first = await showCreate();
  await first.person.click(submitButton());
  await waitingHeading();
  cleanup();

  const second = openCreate(whiskies(4), aTastingAllowance(), first.queryClient);

  expect(await waitingHeading()).toBeVisible();
  succeed();
  await waitFor(() => {
    expect(second.router.state.location.pathname).toBe("/tastings/t1");
  });
  expect(requests).toHaveLength(1);
});

test("after leaving, success does not navigate, and the list is marked outdated", async () => {
  const { succeed } = answering();
  const { person, router, queryClient } = await showCreate();
  const list = tastingQueries.list("c1").queryKey;
  queryClient.setQueryData(list, []);
  await person.click(submitButton());
  await waitingHeading();
  cleanup();

  succeed();

  await waitFor(() => {
    expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
  });
  expect(router.state.location.pathname).toBe("/tastings/new");
});

test("a failure found on returning is shown with the input it was asked with", async () => {
  const { answer } = answering();
  const first = await showCreate();
  await first.person.click(tile(2));
  await first.person.type(wishField(), "Kein Rauch");
  await first.person.click(submitButton());
  await waitingHeading();
  cleanup();
  openCreate(whiskies(4), aTastingAllowance(), first.queryClient);
  await waitingHeading();

  answer.resolve(HttpResponse.error());

  expect(await screen.findByRole("alert")).toHaveTextContent("Die Verbindung war kurz weg.");
});

test("a failed suggestion keeps the input and offers to retry or to choose by hand", async () => {
  server.use(tastingHandlers.refusesSuggesting("c1", "tastings.suggestion-failed", 503));
  const { person } = await showCreate();
  await person.click(tile(2));
  await person.click(screen.getByRole("button", { name: "Eine Person mehr" }));
  await person.type(wishField(), "Kein Rauch");

  await person.click(submitButton());

  const message = await screen.findByRole("alert");
  expect(message).toHaveTextContent("Das hat gerade nicht geklappt. Dein Kontingent bleibt unberührt.");
  await waitFor(() => {
    expect(message.parentElement).toHaveFocus();
  });
  expect(tile(2)).toBeChecked();
  expect(screen.getByText("5")).toBeVisible();
  expect(wishField()).toHaveValue("Kein Rauch");
  expect(screen.getByRole("link", { name: "Selbst zusammenstellen" })).toHaveAttribute(
    "href",
    "/tastings/new/by-hand?cabinet=c1",
  );
  expect(screen.queryByRole("link", { name: "Lieber selbst zusammenstellen" })).not.toBeInTheDocument();

  const sent: unknown[] = [];
  server.use(tastingHandlers.suggests(aTasting(), sent));
  await person.click(screen.getByRole("button", { name: "Erneut versuchen" }));

  await waitFor(() => {
    expect(sent).toEqual([{ bottleCount: 2, tasters: 5, wish: "Kein Rauch" }]);
  });
});

test("after a lost connection the list comes first and there is no retry", async () => {
  server.use(tastingHandlers.losesTheSuggestion("c1"));
  const { person } = await showCreate();

  await person.click(submitButton());

  const message = await screen.findByRole("alert");
  expect(message).toHaveTextContent("Die Verbindung war kurz weg. Vielleicht ist dein Tasting trotzdem fertig.");
  await waitFor(() => {
    expect(message.parentElement).toHaveFocus();
  });
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "‹",
    "In der Liste nachsehen",
    "Selbst zusammenstellen",
  ]);
  expect(screen.getByRole("link", { name: "In der Liste nachsehen" })).toHaveAttribute("href", "/cabinets/c1/tastings");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
});

test("too few Bottles refreshes them and shows what is left", async () => {
  server.use(tastingHandlers.refusesSuggesting("c1", "tastings.too-few-bottles"));
  const { person } = await showCreate();
  server.use(bottleHandlers.list("c1", whiskies(2)));

  await person.click(submitButton());

  expect(await screen.findByRole("alert")).toHaveTextContent("Für so viele Proben gibt es nicht genug");
  await waitFor(() => {
    expect(tiles()).toHaveLength(1);
  });
});
