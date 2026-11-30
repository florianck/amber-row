import { cleanup, screen, waitFor } from "@testing-library/react";
import { delay, http } from "msw";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetBottles } from "../CabinetBottles";
import { aBottle, aListedBottle, bottleHandlers } from "../bottleHandlers";
import { renderEdit } from "./editBottlePage";
import { aPhoto, fakeBrowserPhotos } from "./fakePhotos";
import { renderBottlePage } from "./bottlePage";

const photoUrl = "http://localhost:9000/photos/0123456789abcdef0123456789abcdef";
const newPhotoUrl = "http://localhost:9000/photos/fedcba9876543210fedcba9876543210";

function renderBottle(overrides: Parameters<typeof aBottle>[0] = {}) {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1", ...overrides })));
  return renderBottlePage();
}

test("the Bottle's page shows its photo from the photo store", async () => {
  renderBottle({ photoUrl });

  expect(await screen.findByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute("src", photoUrl);
});

test("a Bottle without a photo shows the bottle outline instead", async () => {
  renderBottle({ photoUrl: null });

  expect(await screen.findByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  expect(screen.queryByRole("img", { name: /Foto von/u })).not.toBeInTheDocument();
});

test("the edit page shows the photo with Foto ersetzen after the fields", async () => {
  renderEdit({ photoUrl });

  const photo = await screen.findByRole("region", { name: "Foto" });
  expect(photo).toContainElement(screen.getByRole("img", { name: "Foto von Metaxa 12 Stars" }));
  expect(screen.getByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute("src", photoUrl);
  expect(screen.getByRole("button", { name: "Foto ersetzen" })).toBeVisible();
  const controls = [...document.querySelectorAll("textarea, button")];
  expect(controls.indexOf(screen.getByRole("textbox", { name: "Notiz" }))).toBeLessThan(
    controls.indexOf(screen.getByRole("button", { name: "Foto ersetzen" })),
  );
});

test("on the edit page a Bottle without a photo offers to add one", async () => {
  renderEdit({ photoUrl: null });

  expect(await screen.findByRole("button", { name: "Foto hinzufügen" })).toBeVisible();
  expect(screen.queryByRole("img", { name: /Foto von/u })).not.toBeInTheDocument();
});

test("Foto ersetzen uploads the new photo under a new key and shows it", async () => {
  fakeBrowserPhotos();
  const stored: File[] = [];
  const replacements: unknown[] = [];
  server.use(
    bottleHandlers.storesPhoto("fedcba9876543210fedcba9876543210", stored),
    bottleHandlers.replacesPhoto(aBottle({ id: "b1", cabinetId: "c1", photoUrl: newPhotoUrl }), replacements),
  );
  const { person } = renderEdit({ photoUrl });

  await person.upload(await screen.findByLabelText("Foto ersetzen"), aPhoto());

  await waitFor(() => {
    expect(screen.getByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute("src", newPhotoUrl);
  });
  expect(stored).toHaveLength(1);
  expect(replacements).toEqual([{ key: "fedcba9876543210fedcba9876543210" }]);
  expect(screen.getByRole("button", { name: "Foto ersetzen" })).not.toHaveAttribute("aria-disabled", "true");
});

test("while the photo is replaced the button says so and waits", async () => {
  fakeBrowserPhotos();
  server.use(http.post("*/api/photos", () => delay("infinite")));
  const { person } = renderEdit({ photoUrl });

  await person.upload(await screen.findByLabelText("Foto ersetzen"), aPhoto());

  expect(await screen.findByRole("button", { name: "Foto wird ersetzt …" })).toHaveAttribute("aria-disabled", "true");
});

test("a replacement that is no photo is refused with a clear German message, and the old photo stays", async () => {
  fakeBrowserPhotos({ readable: false });
  server.use(bottleHandlers.refusesPhoto("photos.unsupported-format"));
  const { person } = renderEdit({ photoUrl });

  await person.upload(
    await screen.findByLabelText("Foto ersetzen"),
    new File(["GIF89a"], "a.gif", { type: "image/gif" }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Diese Datei ist kein Foto im Format JPEG, PNG oder WebP. Wähle bitte ein anderes Bild.",
  );
  expect(screen.getByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute("src", photoUrl);
});

test("Foto ersetzen opens the photo library, but not again while a photo is being replaced", async () => {
  fakeBrowserPhotos();
  server.use(http.post("*/api/photos", () => delay("infinite")));
  const opened = vi.spyOn(HTMLInputElement.prototype, "click");
  const { person } = renderEdit({ photoUrl });

  await person.click(await screen.findByRole("button", { name: "Foto ersetzen" }));
  expect(opened).toHaveBeenCalledOnce();
  await person.upload(screen.getByLabelText("Foto ersetzen"), aPhoto());
  await person.click(await screen.findByRole("button", { name: "Foto wird ersetzt …" }));

  expect(opened).toHaveBeenCalledOnce();
});

test("closing the photo library without a choice keeps the photo", async () => {
  const replacements: unknown[] = [];
  server.use(bottleHandlers.replacesPhoto(aBottle({ id: "b1" }), replacements));
  const { person } = renderEdit({ photoUrl });

  await person.upload(await screen.findByLabelText("Foto ersetzen"), []);

  expect(screen.getByRole("button", { name: "Foto ersetzen" })).toBeVisible();
  expect(replacements).toEqual([]);
});

test("a Bottle's photo is loaded with CORS on its page, the edit page and the Cabinet list, so it can be read offline", async () => {
  renderBottle({ photoUrl });
  expect(await screen.findByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute(
    "crossorigin",
    "anonymous",
  );
  cleanup();

  renderEdit({ photoUrl });
  expect(await screen.findByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute(
    "crossorigin",
    "anonymous",
  );
  cleanup();

  server.use(bottleHandlers.list("c1", [aListedBottle({ id: "b1", name: "Metaxa 12 Stars", photoUrl })]));
  renderWithProviders(<CabinetBottles cabinetId="c1" />);
  const row = await screen.findByRole("link", { name: /Metaxa 12 Stars/u });
  expect(row.querySelector("img")).toHaveAttribute("crossorigin", "anonymous");
});
