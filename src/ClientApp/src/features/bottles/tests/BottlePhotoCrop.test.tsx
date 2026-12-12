import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { renderEdit } from "./editBottlePage";
import { fakeCropLayout } from "./fakeCropLayout";
import { deferred, fakeBrowserPhotos } from "./fakePhotos";

const front = "0123456789abcdef0123456789abcdef";
const back = "fedcba9876543210fedcba9876543210";
const cropped = "00112233445566778899aabbccddeeff";

function photo(key: string, main = false) {
  return { key, url: `http://localhost:9000/photos/${key}`, main };
}

const firstPhoto = () => screen.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" });

async function openTheCropStep(person: ReturnType<typeof renderEdit>["person"], position: number) {
  await person.click(await screen.findByRole("button", { name: `Foto ${String(position)} zuschneiden` }));
  const step = await screen.findByRole("dialog", { name: "Foto zuschneiden" });
  fireEvent.load(await within(step).findByRole("img", { name: `Foto ${String(position)} von Metaxa 12 Stars` }));
  return step;
}

async function applyTheCrop(person: ReturnType<typeof renderEdit>["person"], step: HTMLElement) {
  const apply = within(step).getByRole("button", { name: "Übernehmen" });
  await waitFor(() => {
    expect(apply).not.toHaveAttribute("aria-disabled", "true");
  });
  await person.click(apply);
}

test("Zuschneiden replaces the Main Photo by its 3:4 crop, which stays the Main Photo, after a busy wait", async () => {
  fakeBrowserPhotos({ width: 2000, height: 1500 });
  fakeCropLayout({ width: 2000, height: 1500 });
  const replaced: { key: string; body: unknown }[] = [];
  const answer = deferred();
  server.use(
    bottleHandlers.servesPhotos(),
    bottleHandlers.storesPhoto(cropped),
    http.put("*/api/bottles/b1/photos/:key", async ({ params, request }) => {
      replaced.push({ key: String(params["key"]), body: await request.json() });
      await answer.promise;
      return HttpResponse.json(aBottle({ id: "b1", cabinetId: "c1", photos: [photo(cropped, true), photo(back)] }));
    }),
  );
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  const step = await openTheCropStep(person, 1);
  expect(within(step).getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" })).toHaveAttribute(
    "src",
    photo(front).url,
  );
  await applyTheCrop(person, step);

  expect(await screen.findByText("Foto 1 wird zugeschnitten …")).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Foto 2 zuschneiden" })).toHaveAttribute("aria-disabled", "true");
  answer.resolve();
  await waitFor(() => {
    expect(firstPhoto()).toHaveAttribute("src", photo(cropped).url);
  });
  expect(replaced).toEqual([{ key: front, body: { key: cropped } }]);
  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText("Foto 1 wird zugeschnitten …")).not.toBeInTheDocument();
});

test("a crop that fails leaves the photo as it was and says why in German", async () => {
  fakeBrowserPhotos({ width: 2000, height: 1500 });
  fakeCropLayout({ width: 2000, height: 1500 });
  server.use(
    bottleHandlers.servesPhotos(),
    bottleHandlers.storesPhoto(cropped),
    bottleHandlers.refusesPhotoReplacement("b1", "photos.not-found", 404),
  );
  const { person } = renderEdit({ photos: [photo(front, true), photo(back)] });

  await applyTheCrop(person, await openTheCropStep(person, 2));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Das Foto ist nicht mehr da. Lade es bitte noch einmal hoch.",
  );
  expect(screen.getByRole("img", { name: "Foto 2 von Metaxa 12 Stars" })).toHaveAttribute("src", photo(back).url);
});

test("Abbrechen closes the crop step and changes nothing", async () => {
  fakeCropLayout({ width: 2000, height: 1500 });
  const replaced: { key: string; body: unknown }[] = [];
  server.use(bottleHandlers.replacesPhoto(aBottle({ id: "b1" }), replaced));
  const { person } = renderEdit({ photos: [photo(front, true)] });

  const step = await openTheCropStep(person, 1);
  await person.click(within(step).getByRole("button", { name: "Abbrechen" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(firstPhoto()).toHaveAttribute("src", photo(front).url);
  expect(replaced).toEqual([]);
});

test("offline, no photo can be cropped", async () => {
  const { person } = renderEdit({ photos: [photo(front, true)] });
  const crop = await screen.findByRole("button", { name: "Foto 1 zuschneiden" });

  goOffline();
  await person.click(crop);

  expect(offlineStateOf(crop)).toEqual(needingConnection);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
