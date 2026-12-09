import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetBottles } from "../CabinetBottles";
import { aBottle, aListedBottle, bottleHandlers } from "../bottleHandlers";
import { renderEdit } from "./editBottlePage";
import { aPhoto, fakeBrowserPhotos } from "./fakePhotos";
import { renderBottlePage } from "./bottlePage";

const front = "0123456789abcdef0123456789abcdef";
const back = "fedcba9876543210fedcba9876543210";
const detail = "00112233445566778899aabbccddeeff";
const photoUrl = `http://localhost:9000/photos/${front}`;

function photo(key: string, main = false) {
  return { key, url: `http://localhost:9000/photos/${key}`, main };
}

function renderBottle(overrides: Parameters<typeof aBottle>[0] = {}) {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1", ...overrides })));
  return renderBottlePage();
}

test("the Bottle's page shows its photo from the photo store", async () => {
  renderBottle({ photos: [photo(front, true)] });

  expect(await screen.findByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute("src", photoUrl);
});

test("the Owner's Bottle page shows every photo in the gallery Guests see, Main Photo first", async () => {
  renderBottle({ photos: [photo(back, true), photo(front)] });

  expect(await screen.findByRole("region", { name: "Fotos von Metaxa 12 Stars" })).toBeVisible();
  expect(screen.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toHaveAttribute(
    "src",
    `http://localhost:9000/photos/${back}`,
  );
  expect(screen.getByRole("img", { name: "Foto 2 von Metaxa 12 Stars" })).toHaveAttribute("src", photoUrl);
});

test("a Bottle without a photo shows the bottle outline instead", async () => {
  renderBottle({ photos: [] });

  expect(await screen.findByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  expect(screen.queryByRole("img", { name: /Foto von/u })).not.toBeInTheDocument();
});

test("the edit page shows every photo after the fields, the Main Photo first and starred", async () => {
  renderEdit({ photos: [photo(front, true), photo(back), photo(detail)] });

  const section = await screen.findByRole("region", { name: "Fotos" });
  expect(
    within(section)
      .getAllByRole("img")
      .map((image) => image.getAttribute("src")),
  ).toEqual([photo(front).url, photo(back).url, photo(detail).url]);
  expect(screen.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("button", { name: "Foto 3 als Hauptfoto" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("button", { name: "Foto 3 entfernen" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Foto hinzufügen" })).not.toBeInTheDocument();
  const controls = [...document.querySelectorAll("textarea, button")];
  expect(controls.indexOf(screen.getByRole("textbox", { name: "Notiz" }))).toBeLessThan(
    controls.indexOf(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })),
  );
});

test("on the edit page a Bottle without a photo offers to add one", async () => {
  renderEdit({ photos: [] });

  expect(await screen.findByRole("button", { name: "Foto hinzufügen" })).toBeVisible();
  expect(screen.queryByRole("img", { name: /Foto 1 von/u })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /als Hauptfoto/u })).not.toBeInTheDocument();
});

test("Foto hinzufügen uploads the photo, adds its key to the Bottle and shows it", async () => {
  fakeBrowserPhotos();
  const stored: File[] = [];
  const added: unknown[] = [];
  server.use(
    bottleHandlers.storesPhoto(back, stored),
    bottleHandlers.addsPhoto(aBottle({ id: "b1", cabinetId: "c1", photos: [photo(front, true), photo(back)] }), added),
  );
  const { person } = renderEdit({ photos: [photo(front, true)] });

  await person.upload(await screen.findByLabelText("Foto hinzufügen"), aPhoto());

  expect(await screen.findByRole("img", { name: "Foto 2 von Metaxa 12 Stars" })).toHaveAttribute(
    "src",
    photo(back).url,
  );
  expect(stored).toHaveLength(1);
  expect(added).toEqual([{ key: back }]);
  expect(screen.getByRole("button", { name: "Foto hinzufügen" })).not.toHaveAttribute("aria-disabled", "true");
});

test("the star makes another photo the Main Photo", async () => {
  const starred: unknown[] = [];
  server.use(
    bottleHandlers.marksMainPhoto(
      aBottle({ id: "b1", cabinetId: "c1", photos: [photo(back, true), photo(front)] }),
      starred,
    ),
  );
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  await person.click(await screen.findByRole("button", { name: "Foto 2 als Hauptfoto" }));

  await waitFor(() => {
    expect(screen.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toHaveAttribute("src", photo(back).url);
  });
  expect(starred).toEqual([{ key: back }]);
  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
});

test("the star of the Main Photo asks nothing of the API", async () => {
  const starred: unknown[] = [];
  server.use(bottleHandlers.marksMainPhoto(aBottle({ id: "b1" }), starred));
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  await person.click(await screen.findByRole("button", { name: "Foto 1 als Hauptfoto" }));

  expect(starred).toEqual([]);
});

test("removing a photo takes it off the Bottle", async () => {
  const removed: string[] = [];
  server.use(bottleHandlers.removesPhoto(aBottle({ id: "b1", cabinetId: "c1", photos: [photo(back, true)] }), removed));
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  await person.click(await screen.findByRole("button", { name: "Foto 1 entfernen" }));

  await waitFor(() => {
    expect(screen.queryByRole("img", { name: "Foto 2 von Metaxa 12 Stars" })).not.toBeInTheDocument();
  });
  expect(removed).toEqual([front]);
  expect(screen.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toHaveAttribute("src", photo(back).url);
});

test("while a photo is added every photo action waits", async () => {
  fakeBrowserPhotos();
  server.use(http.post("*/api/photos", () => delay("infinite")));
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  await person.upload(await screen.findByLabelText("Foto hinzufügen"), aPhoto());

  expect(await screen.findByRole("button", { name: "Foto wird hinzugefügt …" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "Foto 1 entfernen" })).toHaveAttribute("aria-disabled", "true");
});

test("a file that is no photo is explained in German and the photos stay", async () => {
  fakeBrowserPhotos({ readable: false });
  server.use(bottleHandlers.refusesPhoto("photos.unsupported-format"));
  const { person } = renderEdit({ photos: [photo(front, true)] });

  await person.upload(
    await screen.findByLabelText("Foto hinzufügen"),
    new File(["GIF89a"], "a.gif", { type: "image/gif" }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Diese Datei ist kein Foto im Format JPEG, PNG oder WebP. Wähle bitte ein anderes Bild.",
  );
  expect(screen.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toHaveAttribute("src", photo(front).url);
});

test("a fourth photo is refused in German", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto(detail), bottleHandlers.refusesPhotoChange("b1", "bottles.too-many-photos"));
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  await person.upload(await screen.findByLabelText("Foto hinzufügen"), aPhoto());

  expect(await screen.findByRole("alert")).toHaveTextContent("Eine Flasche hat höchstens drei Fotos.");
});

type Person = ReturnType<typeof renderEdit>["person"];

const photoActions = {
  adding: (person: Person) => person.upload(screen.getByLabelText("Foto hinzufügen"), aPhoto()),
  starring: (person: Person) => person.click(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })),
  removing: (person: Person) => person.click(screen.getByRole("button", { name: "Foto 2 entfernen" })),
};

const refusals = {
  adding: bottleHandlers.refusesPhoto("photos.unsupported-format"),
  starring: http.put("*/api/bottles/b1/main-photo", () =>
    HttpResponse.json({ code: "photos.not-found" }, { status: 404 }),
  ),
  removing: http.delete("*/api/bottles/b1/photos/:key", () =>
    HttpResponse.json({ code: "photos.not-found" }, { status: 404 }),
  ),
};

test.each([
  ["adding", "starring"],
  ["starring", "removing"],
  ["removing", "adding"],
] as const)("after a refused %s, %s clears the message", async (refused, next) => {
  fakeBrowserPhotos();
  server.use(refusals[refused]);
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });
  await screen.findByRole("button", { name: "Foto 2 als Hauptfoto" });
  await photoActions[refused](person);
  expect(await screen.findByRole("alert")).toBeVisible();
  const changed = aBottle({ id: "b1", cabinetId: "c1", photos: [photo(front, true), photo(back)] });
  server.use(
    bottleHandlers.storesPhoto(detail),
    bottleHandlers.addsPhoto(changed),
    bottleHandlers.marksMainPhoto(changed),
    bottleHandlers.removesPhoto(changed),
  );

  await photoActions[next](person);

  await waitFor(() => {
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

test("Foto hinzufügen opens the photo library, but not again while a photo is being added", async () => {
  fakeBrowserPhotos();
  server.use(http.post("*/api/photos", () => delay("infinite")));
  const opened = vi.spyOn(HTMLInputElement.prototype, "click");
  const { person } = renderEdit({ photos: [] });

  await person.click(await screen.findByRole("button", { name: "Foto hinzufügen" }));
  expect(opened).toHaveBeenCalledOnce();
  await person.upload(screen.getByLabelText("Foto hinzufügen"), aPhoto());
  await person.click(await screen.findByRole("button", { name: "Foto wird hinzugefügt …" }));

  expect(opened).toHaveBeenCalledOnce();
});

test("closing the photo library without a choice keeps the photos", async () => {
  const added: unknown[] = [];
  server.use(bottleHandlers.addsPhoto(aBottle({ id: "b1" }), added));
  const { person } = renderEdit({ photos: [photo(front, true)] });

  await person.upload(await screen.findByLabelText("Foto hinzufügen"), []);

  expect(screen.getByRole("button", { name: "Foto hinzufügen" })).toBeVisible();
  expect(added).toEqual([]);
});

test("a Bottle's photo is loaded with CORS on its page, the edit page and the Cabinet list, so it can be read offline", async () => {
  renderBottle({ photos: [photo(front, true)] });
  expect(await screen.findByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute(
    "crossorigin",
    "anonymous",
  );
  cleanup();

  renderEdit({ photos: [photo(front, true)] });
  expect(await screen.findByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toHaveAttribute(
    "crossorigin",
    "anonymous",
  );
  cleanup();

  server.use(bottleHandlers.list("c1", [aListedBottle({ id: "b1", name: "Metaxa 12 Stars", photoUrl })]));
  renderWithProviders(<CabinetBottles cabinetId="c1" />);
  const row = await screen.findByRole("link", { name: /Metaxa 12 Stars/u });
  expect(row.querySelector("img")).toHaveAttribute("crossorigin", "anonymous");
});
