import { act, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../../bottles/bottleHandlers";
import { aDram, tastingHandlers } from "../tastingHandlers";
import { aWhisky } from "./byHandPage";
import { button, cabinet, names, save, showLineUp, three } from "./lineUpPage";
import { lineUp } from "./tastingPage";

type Person = Awaited<ReturnType<typeof showLineUp>>["person"];

const sheet = () => screen.getByRole("dialog", { name: "Flasche auswählen" });
const offered = () =>
  within(within(sheet()).getByRole("list"))
    .getAllByRole("button")
    .map((option) => option.textContent.replaceAll(/\s+/gu, " ").trim());
const add = () => button("Flasche hinzufügen");
const failure = () => screen.queryByText("Das hat nicht geklappt. Versuch es bitte noch einmal.");

async function open(person: Person, name: string) {
  await person.click(button(name));
  await screen.findByRole("dialog", { name: "Flasche auswählen" });
  await within(sheet()).findByRole("list");
}

async function pick(person: Person, name: string) {
  await person.click(within(sheet()).getByRole("button", { name: new RegExp(`^${name}`, "u") }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
}

const sixDrams = () =>
  three({
    drams: Array.from({ length: 6 }, (_, index) =>
      aDram({ id: `d${index + 1}`, bottleId: `x${index + 1}`, name: `Whisky ${index + 1}` }),
    ),
  });

test("the sheet offers the unfinished Whiskies that are not in the draft, Off-menu last with its label", async () => {
  const { person } = await showLineUp();

  await open(person, "Arran austauschen");

  expect(offered()).toEqual(["Dalwhinnie", "Fettercairn", "Nikka Nicht auf der Karte"]);
  expect(sheet()).toHaveAccessibleDescription("Alle Whiskys, die noch nicht dabei sind.");
});

test("the sheet shows age and strength of the Whiskies it offers", async () => {
  const glenfarclas = aWhisky("Glenfarclas", { style: "Single Malt", ageInYears: 15, alcoholByVolume: 46 });
  const { person } = await showLineUp(three(), [...cabinet, glenfarclas]);

  await open(person, "Arran austauschen");

  expect(offered()).toContain("Glenfarclas Single Malt · 15 Jahre · 46 %");
});

test("with every Whisky in the draft the sheet says so", async () => {
  const { person } = await showLineUp(three(), [aWhisky("Arran", { id: "b1" })]);

  await person.click(add());

  expect(await screen.findByText("Alle Whiskys aus diesem Barschrank sind schon dabei.")).toBeVisible();
});

test("while the Whiskies are on their way the sheet reports no failure", async () => {
  const { person } = await showLineUp();
  server.use(http.get("*/api/cabinets/:cabinetId/bottles", () => delay("infinite")));

  await person.click(add());

  await screen.findByRole("dialog", { name: "Flasche auswählen" });
  expect(within(sheet()).queryByRole("list")).not.toBeInTheDocument();
  expect(failure()).not.toBeInTheDocument();
});

test("when the Whiskies cannot be loaded the sheet says so", async () => {
  const { person } = await showLineUp();
  server.use(http.get("*/api/cabinets/:cabinetId/bottles", () => new HttpResponse(null, { status: 500 })));

  await person.click(add());

  await waitFor(() => {
    expect(failure()).toBeVisible();
  });
});

test("Whiskies loaded before stay on offer when asking again fails", async () => {
  const { person, queryClient } = await showLineUp();
  await open(person, "Arran austauschen");
  server.use(http.get("*/api/cabinets/:cabinetId/bottles", () => new HttpResponse(null, { status: 500 })));

  await act(() => queryClient.refetchQueries({ queryKey: ["bottles"] }));

  expect(offered()).toContain("Dalwhinnie");
  expect(failure()).not.toBeInTheDocument();
});

test("a swapped Bottle keeps the place, has no prepared text, takes the focus and is announced", async () => {
  const received: unknown[] = [];
  const { person } = await showLineUp();
  server.use(tastingHandlers.setsLineUp(three(), received));

  await open(person, "Bowmore austauschen");
  await pick(person, "Dalwhinnie");

  const card = lineUp()[1];
  expect(card).toHaveAccessibleName("Dalwhinnie");
  expect(card).toHaveTextContent("Ohne vorbereiteten Text");
  expect(lineUp()[0]).not.toHaveTextContent("Ohne vorbereiteten Text");
  await waitFor(() => {
    expect(card).toHaveFocus();
  });
  expect(screen.getByRole("status")).toHaveTextContent("Dalwhinnie, jetzt Platz 2 von 3");

  await person.click(save());
  await waitFor(() => {
    expect(received).toEqual([{ drams: [{ dramId: "d1" }, { bottleId: "b4" }, { dramId: "d3" }] }]);
  });
});

test("swapping back to the original Bottle brings back its Dram, sent by dramId", async () => {
  const { person } = await showLineUp();

  await open(person, "Bowmore austauschen");
  await pick(person, "Dalwhinnie");
  await open(person, "Dalwhinnie austauschen");
  await pick(person, "Bowmore");

  expect(names()).toEqual(["Arran", "Bowmore", "Caol Ila"]);
  expect(lineUp()[1]).not.toHaveTextContent("Ohne vorbereiteten Text");
  expect(save()).toHaveAttribute("aria-disabled", "true");
});

test("an added Bottle goes last and takes the focus", async () => {
  const { person } = await showLineUp();

  await open(person, "Flasche hinzufügen");
  await pick(person, "Fettercairn");

  expect(lineUp()).toHaveLength(4);
  expect(lineUp()[3]).toHaveAccessibleName("Fettercairn");
  await waitFor(() => {
    expect(lineUp()[3]).toHaveFocus();
  });
  expect(screen.getByRole("status")).toHaveTextContent("Fettercairn, jetzt Platz 4 von 4");
});

test("at six Drams nothing can be added, and the reason is written", async () => {
  await showLineUp(sixDrams());

  expect(add()).toBeDisabled();
  expect(add()).toHaveAccessibleDescription("Mehr als sechs Flaschen sind zu viel für einen Abend.");
});

test.each([
  ["Escape", (person: Person) => person.keyboard("{Escape}")],
  ["the button", (person: Person) => person.click(within(sheet()).getByRole("button", { name: "Abbrechen" }))],
])("closing with %s changes nothing and returns the focus", async (_way, close) => {
  const { person } = await showLineUp();
  await open(person, "Bowmore austauschen");

  await close(person);

  await waitFor(() => {
    expect(button("Bowmore austauschen")).toHaveFocus();
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(save()).toHaveAttribute("aria-disabled", "true");
});

test("a Bottle that became unavailable is reported and no longer offered", async () => {
  const { person } = await showLineUp();
  await open(person, "Arran austauschen");
  await pick(person, "Dalwhinnie");
  server.use(
    tastingHandlers.refusesLineUp("t1", "tastings.bottle-not-suitable"),
    bottleHandlers.list(
      "c1",
      cabinet.filter((bottle) => bottle.id !== "b4"),
    ),
  );

  await person.click(save());

  expect(await screen.findByText(/Eine Flasche ist nicht mehr verfügbar/u)).toBeVisible();
  await open(person, "Dalwhinnie austauschen");
  await waitFor(() => {
    expect(offered()).not.toContain("Dalwhinnie");
  });
});
