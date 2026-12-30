import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../../bottles/bottleHandlers";
import { aTasting, tastingHandlers } from "../tastingHandlers";
import { aWhisky, box, showByHand, submitButton, threeWhiskies } from "./byHandPage";

test("a Tasting made by hand takes the title, the people and the chosen Whiskies to the server", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  const { person, router } = await showByHand();
  const title = screen.getByRole("textbox", { name: "Titel" });
  expect(title).toHaveValue("Whisky-Tasting");

  await person.clear(title);
  await person.type(title, "Für Samstag");
  await person.click(screen.getByRole("button", { name: "Eine Person mehr" }));
  await person.click(box("Caol Ila"));
  await person.click(box("Ardbeg"));
  await person.click(submitButton());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/tastings/t1");
  });
  expect(sent).toEqual([{ title: "Für Samstag", tasters: 5, bottleIds: ["Caol Ila", "Ardbeg"] }]);
  expect(router.history.length).toBe(1);
});

test("the whole form works by keyboard", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  const { person } = await showByHand();

  box("Ardbeg").focus();
  await person.keyboard(" ");
  await person.tab();
  await person.keyboard(" ");
  screen.getByRole("button", { name: "Eine Person weniger" }).focus();
  await person.keyboard("{Enter}");
  submitButton().focus();
  await person.keyboard("{Enter}");

  await waitFor(() => {
    expect(sent).toEqual([{ title: "Whisky-Tasting", tasters: 3, bottleIds: ["Ardbeg", "Balvenie"] }]);
  });
});

test("fewer than two chosen Whiskies are not sent", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  const { person } = await showByHand();

  await person.click(box("Ardbeg"));
  await person.click(submitButton());

  expect(await screen.findByRole("alert")).toHaveTextContent("Wähle mindestens zwei Flaschen.");
  expect(sent).toEqual([]);

  await person.click(box("Balvenie"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("at six Whiskies no seventh can be chosen, and the reason is given", async () => {
  const names = ["A", "B", "C", "D", "E", "F", "G"];
  const { person } = await showByHand(names.map((name) => aWhisky(name)));
  for (const name of names.slice(0, 5)) {
    await person.click(box(name));
  }
  expect(box("G")).not.toHaveAttribute("aria-disabled", "true");
  expect(screen.getByText("Ausgewählt: 5 von höchstens 6")).toBeVisible();

  await person.click(box("F"));
  await person.click(box("G"));

  expect(box("G")).not.toBeChecked();
  expect(box("G")).toHaveAttribute("aria-disabled", "true");
  expect(box("G")).toHaveAccessibleDescription("Mehr als sechs Flaschen sind zu viel für einen Abend.");
  expect(screen.getByText("Ausgewählt: 6 von höchstens 6")).toBeVisible();

  await person.click(box("A"));
  expect(box("G")).not.toHaveAttribute("aria-disabled", "true");
  expect(screen.queryByText("Mehr als sechs Flaschen sind zu viel für einen Abend.")).not.toBeInTheDocument();
});

test.each([
  [" ", "Gib dem Tasting einen Titel mit höchstens 80 Zeichen."],
  ["x".repeat(81), "Gib dem Tasting einen Titel mit höchstens 80 Zeichen."],
])("the title %j is refused at the field", async (typed, message) => {
  const { person } = await showByHand();
  const title = screen.getByRole("textbox", { name: "Titel" });
  await person.click(box("Ardbeg"));
  await person.click(box("Balvenie"));
  await person.clear(title);
  await person.type(title, typed);

  await person.click(submitButton());

  expect(await screen.findByText(message)).toBeVisible();
  expect(title).toHaveFocus();
});

test("people are counted from 1 to 20 with the pour of one bottle below", async () => {
  const { person } = await showByHand();
  const fewer = screen.getByRole("button", { name: "Eine Person weniger" });
  const more = screen.getByRole("button", { name: "Eine Person mehr" });
  const people = screen.getByRole("group", { name: "Wie viele seid ihr?" });
  expect(people).toHaveTextContent("4");
  expect(screen.getByText("Je 2 cl – pro Flasche werden 8 cl gebraucht.")).toBeVisible();

  for (let press = 0; press < 4; press++) {
    await person.click(fewer);
  }
  expect(within(people).getByRole("status")).toHaveTextContent(/^1$/u);
  expect(fewer).toHaveAttribute("aria-disabled", "true");
  expect(more).not.toHaveAttribute("aria-disabled", "true");

  for (let press = 0; press < 20; press++) {
    await person.click(more);
  }
  expect(within(people).getByRole("status")).toHaveTextContent(/^20$/u);
  expect(more).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByText("Je 2 cl – pro Flasche werden 40 cl gebraucht.")).toBeVisible();
});

test.each([
  ["tastings.bottle-not-suitable", "Eine Flasche ist nicht mehr verfügbar. Wähl bitte eine andere."],
  ["tastings.title-invalid", "Gib dem Tasting einen Titel mit höchstens 80 Zeichen."],
  ["something.else", "Das hat nicht geklappt. Versuch es bitte noch einmal."],
])("the server's refusal %s is shown in words", async (code, message) => {
  server.use(tastingHandlers.refusesLiningUp("c1", code));
  const { person } = await showByHand();
  await person.click(box("Ardbeg"));
  await person.click(box("Balvenie"));

  await person.click(submitButton());

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

test("a Whisky that has gone in the meantime leaves the list and the choice", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.refusesLiningUp("c1", "tastings.bottle-not-suitable"));
  const { person } = await showByHand();
  await person.click(box("Ardbeg"));
  await person.click(box("Balvenie"));
  server.use(bottleHandlers.list("c1", threeWhiskies.slice(1)));

  await person.click(submitButton());

  await waitFor(() => {
    expect(screen.queryByRole("checkbox", { name: /^Ardbeg/u })).not.toBeInTheDocument();
  });
  expect(screen.getByText("Ausgewählt: 1 von höchstens 6")).toBeVisible();
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  await person.click(box("Caol Ila"));
  await person.click(submitButton());
  await waitFor(() => {
    expect(sent).toEqual([{ title: "Whisky-Tasting", tasters: 4, bottleIds: ["Balvenie", "Caol Ila"] }]);
  });
});

test("a double tap creates one Tasting", async () => {
  const sent: unknown[] = [];
  const gate = new EventTarget();
  const answer = new Promise((resolve) => {
    gate.addEventListener("open", resolve, { once: true });
  });
  server.use(
    http.post("*/api/cabinets/c1/tastings", async ({ request }) => {
      sent.push(await request.json());
      await answer;
      return HttpResponse.json(aTasting(), { status: 201 });
    }),
  );
  const { person, router } = await showByHand();
  await person.click(box("Ardbeg"));
  await person.click(box("Balvenie"));

  await person.dblClick(submitButton());
  await screen.findByRole("button", { name: "Wird angelegt …" });
  gate.dispatchEvent(new Event("open"));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/tastings/t1");
  });
  expect(sent).toHaveLength(1);
});

test("offline, no Tasting can be created", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  const { person } = await showByHand();
  await person.click(box("Ardbeg"));
  await person.click(box("Balvenie"));

  goOffline();
  await person.click(submitButton());

  expect(offlineStateOf(submitButton())).toEqual(needingConnection);
  expect(sent).toEqual([]);
});

test("each Whisky shows what is known of style, age and strength", async () => {
  await showByHand([
    aWhisky("Ardbeg", { style: "Single Malt", ageInYears: 10, alcoholByVolume: 46.3 }),
    aWhisky("Balvenie", { alcoholByVolume: 40 }),
    aWhisky("Caol Ila"),
  ]);

  const boxes = screen.getAllByRole("checkbox");
  expect(boxes[0]).toHaveAccessibleName("Ardbeg Single Malt · 10 Jahre · 46,3 %");
  expect(boxes[1]).toHaveAccessibleName("Balvenie 40 %");
  expect(boxes[2]).toHaveAccessibleName("Caol Ila");
});

test("Off-menu Whiskies come last and say so, Finished ones and other spirits are absent", async () => {
  await showByHand([
    aWhisky("Ardbeg", { offMenu: true, onMenu: false }),
    aWhisky("Balvenie"),
    aWhisky("Caol Ila", { finished: true, onMenu: false }),
    aWhisky("Diplomatico", { spiritCategory: "rum" }),
  ]);

  const boxes = screen.getAllByRole("checkbox");
  expect(boxes).toHaveLength(2);
  expect(boxes[0]).toHaveAccessibleName("Balvenie");
  expect(boxes[1]).toHaveAccessibleName("Ardbeg Nicht auf der Karte");
});

test.each([
  [[], "In diesem Barschrank steht noch kein passender Whisky."],
  [[aWhisky("Ardbeg")], "In diesem Barschrank steht erst ein passender Whisky."],
])("with fewer than two Whiskies there is no form, only the way to add one", async (bottles, explanation) => {
  await showByHand(bottles);

  expect(screen.getByRole("heading", { level: 2, name: "Dafür braucht es zwei Whiskys" })).toBeVisible();
  expect(screen.getByText(explanation)).toBeVisible();
  expect(screen.getByRole("link", { name: "Flasche hinzufügen" })).toHaveAttribute("href", "/bottles/new?cabinet=c1");
  expect(screen.queryByRole("button", { name: "Tasting anlegen" })).not.toBeInTheDocument();
});

test("Back leads to the Cabinet's Tastings", async () => {
  await showByHand();

  expect(screen.getByRole("link", { name: "Zurück zu den Tastings" })).toHaveAttribute("href", "/cabinets/c1/tastings");
});

test("each Whisky is told apart by its photo or a drawn bottle, and by its style", async () => {
  await showByHand([aWhisky("Ardbeg", { photoUrl: "http://localhost:9000/a", style: "Single Malt" }), aWhisky("Oban")]);

  const choice = screen.getByRole("group", { name: "Welche Flaschen?" });
  const [pictured, drawn] = within(choice).getAllByRole("listitem");
  expect(pictured?.querySelector("img")).toHaveAttribute("src", "http://localhost:9000/a");
  expect(drawn?.querySelector("img")).toBeNull();
  expect(drawn?.querySelector("svg")).toBeInTheDocument();
  expect(box("Ardbeg")).toHaveAccessibleName("Ardbeg Single Malt");
  expect(box("Oban")).toHaveAccessibleName("Oban");
});

test("unticking a Whisky takes only that one out of the Tasting", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  const { person } = await showByHand();
  for (const name of ["Ardbeg", "Balvenie", "Caol Ila", "Balvenie"]) {
    await person.click(box(name));
  }

  await person.click(submitButton());

  await waitFor(() => {
    expect(sent).toEqual([{ title: "Whisky-Tasting", tasters: 4, bottleIds: ["Ardbeg", "Caol Ila"] }]);
  });
});

test("a title of 80 characters is accepted", async () => {
  const sent: unknown[] = [];
  server.use(tastingHandlers.linesUp(aTasting(), sent));
  const { person } = await showByHand();
  await person.click(box("Ardbeg"));
  await person.click(box("Balvenie"));
  await person.clear(screen.getByRole("textbox", { name: "Titel" }));
  await person.type(screen.getByRole("textbox", { name: "Titel" }), "x".repeat(80));

  await person.click(submitButton());

  await waitFor(() => {
    expect(sent).toHaveLength(1);
  });
});
