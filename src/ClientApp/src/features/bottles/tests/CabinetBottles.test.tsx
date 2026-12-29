import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetBottles } from "../CabinetBottles";
import { aListedBottle, bottleHandlers, aBottle } from "../bottleHandlers";
import { bottleQueries } from "../bottleQueries";
import { answeredAWhileAgo, watchRequests } from "../../../testing/taps";

test("an empty Cabinet offers one way forward: adding the first Bottle", async () => {
  server.use(bottleHandlers.list("c1", []));
  const { person } = renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
  expect(screen.getByText("Fotografiere eine Flasche, Amber Row füllt die Angaben für dich aus.")).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Erste Flasche hinzufügen" }));

  const sheet = await screen.findByRole("dialog", { name: "Flasche hinzufügen" });
  expect(within(sheet).getByRole("link", { name: /Ohne Foto fortfahren/u })).toHaveAttribute(
    "href",
    "/bottles/new?cabinet=c1",
  );
});

test("the way to a Tasting stands above the Bottles, also when none is on the Menu", async () => {
  server.use(bottleHandlers.list("c1", [aListedBottle({ id: "b1", onMenu: false })]));
  renderWithProviders(<CabinetBottles cabinetId="c1" tastingEntry={<p>Weg zum Tasting</p>} />);

  const entry = await screen.findByText("Weg zum Tasting");
  expect(entry.compareDocumentPosition(screen.getByRole("link"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test("an empty Cabinet offers no way to a Tasting", async () => {
  server.use(bottleHandlers.list("c1", []));
  renderWithProviders(<CabinetBottles cabinetId="c1" tastingEntry={<p>Weg zum Tasting</p>} />);

  expect(await screen.findByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
  expect(screen.queryByText("Weg zum Tasting")).not.toBeInTheDocument();
});

test("the Bottles are listed under one heading per Spirit Category, in the fixed order", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({ id: "b1", name: "Diplomático", spiritCategory: "rum", style: "Añejo", ageInYears: 12 }),
      aListedBottle({ id: "b2", name: "Lagavulin 16", spiritCategory: "whisky", ageInYears: 16, alcoholByVolume: 43 }),
      aListedBottle({ id: "b3", name: "Monkey 47", spiritCategory: "gin", style: "Dry Gin", alcoholByVolume: 47 }),
      aListedBottle({ id: "b4", name: "Talisker 10", spiritCategory: "whisky", ageInYears: 10, alcoholByVolume: 45.8 }),
    ]),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const headings = await screen.findAllByRole("heading", { level: 2 });
  expect(headings.map((heading) => heading.textContent)).toEqual(["Whisky", "Rum", "Gin"]);
  const whisky = screen.getByRole("region", { name: "Whisky" });
  expect(
    within(whisky)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Lagavulin 16Amber Spirit · 16 Jahre · 43 %›", "Talisker 10Amber Spirit · 10 Jahre · 45,8 %›"]);
  expect(within(whisky).getByRole("link", { name: /Lagavulin 16/u })).toHaveAttribute("href", "/bottles/b2");
  expect(screen.getByText("4 Flaschen auf der Karte")).toBeVisible();
  expect(screen.queryByText("Ausgetrunken")).not.toBeInTheDocument();
});

test("a row shows only the facts the Bottle has", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({
        name: "Cointreau",
        spiritCategory: "liqueur",
        style: null,
        ageInYears: 1,
        alcoholByVolume: null,
      }),
      aListedBottle({
        id: "b2",
        name: "Unbekannt",
        spiritCategory: "other",
        style: null,
        ageInYears: null,
        alcoholByVolume: null,
      }),
    ]),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByRole("link", { name: /Cointreau/u })).toHaveTextContent(/^Cointreau1 Jahr›$/u);
  expect(screen.getByRole("link", { name: /Unbekannt/u })).toHaveTextContent(/^Unbekannt›$/u);
  expect(screen.getByRole("heading", { name: "Likör" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Sonstiges" })).toBeVisible();
  expect(screen.getByText("2 Flaschen auf der Karte")).toBeVisible();
});

test("one Bottle on the Menu is counted in the singular", async () => {
  server.use(bottleHandlers.list("c1", [aListedBottle(), aListedBottle({ id: "b2", offMenu: true, onMenu: false })]));
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByText("1 Flasche auf der Karte")).toBeVisible();
});

test("every Spirit Category has its German heading", async () => {
  const categories = [
    "whisky",
    "brandy-and-cognac",
    "rum",
    "gin",
    "vodka",
    "tequila-and-mezcal",
    "liqueur",
    "other",
  ] as const;
  server.use(
    bottleHandlers.list(
      "c1",
      categories.map((spiritCategory) => aListedBottle({ id: spiritCategory, spiritCategory })),
    ),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const headings = await screen.findAllByRole("heading", { level: 2 });
  expect(headings.map((heading) => heading.textContent)).toEqual([
    "Whisky",
    "Brandy & Cognac",
    "Rum",
    "Gin",
    "Wodka",
    "Tequila & Mezcal",
    "Likör",
    "Sonstiges",
  ]);
});

test("a row shows the Bottle's photo, or the bottle outline without one", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({ id: "b1", name: "Metaxa 12 Stars", photoUrl: "http://localhost:9000/photos/abc" }),
      aListedBottle({ id: "b2", name: "Metaxa 7 Stars", photoUrl: null }),
    ]),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const withPhoto = await screen.findByRole("link", { name: /Metaxa 12 Stars/u });
  expect(withPhoto.querySelector("img")).toHaveAttribute("src", "http://localhost:9000/photos/abc");
  expect(screen.getByRole("link", { name: /Metaxa 7 Stars/u }).querySelector("img")).toBeNull();
});

test("Off-menu Bottles follow the Spirit Categories, and Finished ones wait collapsed at the end", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({ id: "b1", name: "Ardbeg 10", spiritCategory: "whisky", finished: true, onMenu: false }),
      aListedBottle({ id: "b2", name: "Diplomático", spiritCategory: "rum" }),
      aListedBottle({
        id: "b3",
        name: "Hennessy XO",
        spiritCategory: "brandy-and-cognac",
        offMenu: true,
        onMenu: false,
      }),
      aListedBottle({ id: "b4", name: "Port Ellen", spiritCategory: "whisky", offMenu: true, onMenu: false }),
      aListedBottle({
        id: "b5",
        name: "Zacapa 23",
        spiritCategory: "rum",
        offMenu: true,
        finished: true,
        onMenu: false,
      }),
    ]),
  );
  const { person } = renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const headings = await screen.findAllByRole("heading", { level: 2 });
  expect(headings.map((heading) => heading.textContent)).toEqual(["Rum", "Nicht auf der Karte"]);
  expect(within(screen.getByRole("region", { name: "Rum" })).getAllByRole("link")).toHaveLength(1);
  expect(
    within(screen.getByRole("region", { name: "Nicht auf der Karte" }))
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/bottles/b3", "/bottles/b4"]);
  expect(screen.getByText("1 Flasche auf der Karte")).toBeVisible();
  const finished = screen.getByRole("group", { name: /^Ausgetrunken\s?2$/u });
  expect(within(finished).getByRole("link", { name: /Ardbeg 10/u })).not.toBeVisible();

  await person.click(screen.getByText("Ausgetrunken"));

  expect(
    within(finished)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/bottles/b1", "/bottles/b5"]);
  expect(within(finished).getByRole("link", { name: /Zacapa 23/u })).toBeVisible();
});

test("a Cabinet with only Finished Bottles shows no empty sections", async () => {
  server.use(bottleHandlers.list("c1", [aListedBottle({ finished: true, onMenu: false })]));
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByText("0 Flaschen auf der Karte")).toBeVisible();
  expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
  expect(screen.getByRole("group", { name: /^Ausgetrunken\s?1$/u })).toContainElement(screen.getByText("Ausgetrunken"));
  expect(screen.getByText("Ausgetrunken")).toBeVisible();
});

test("tapping a Bottle asks for it again behind the page", async () => {
  server.use(bottleHandlers.detail(aBottle({ id: "b1" })));
  const queryClient = answeredAWhileAgo(
    [bottleQueries.list("c1").queryKey, [aListedBottle({ id: "b1", name: "Talisker 10" })]],
    [bottleQueries.detail("b1").queryKey, aBottle({ id: "b1" })],
  );
  const asked = watchRequests();
  const { person } = renderWithProviders(<CabinetBottles cabinetId="c1" />, { queryClient });

  await person.click(await screen.findByRole("link", { name: /Talisker 10/u }));

  expect(asked).toEqual(["/api/bottles/b1"]);
});
