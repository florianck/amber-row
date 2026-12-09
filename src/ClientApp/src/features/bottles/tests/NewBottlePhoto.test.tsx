import { act, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { takeNewBottlePhoto } from "../newBottlePhoto";
import { aPhoto, deferred, fakeBrowserPhotos } from "./fakePhotos";
import { chooseSpiritCategory, renderPage, save } from "./newBottlePage";

const key = "0123456789abcdef0123456789abcdef";

function uploadAnsweredLater() {
  const answered = deferred();
  server.use(
    http.post("*/api/photos", async () => {
      await answered.promise;
      return HttpResponse.json({ key }, { status: 201 });
    }),
  );
  return answered.resolve;
}

test("the form opens with the photo while it uploads, and saving waits for the upload", async () => {
  fakeBrowserPhotos();
  const answerTheUpload = uploadAnsweredLater();
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), received));
  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhoto(aPhoto());
  });
  const { person, router } = renderPage();

  expect(await screen.findByRole("img", { name: "Dein Foto der Flasche" })).toHaveAttribute("src", "blob:preview-1");
  expect(screen.getByRole("status")).toHaveTextContent("Foto wird hochgeladen …");
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Metaxa 12 Stars");
  await chooseSpiritCategory(person, "Brandy & Cognac");
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(save()).toHaveAccessibleDescription("Warte, bis das Foto hochgeladen ist.");

  answerTheUpload();
  await act(() => taking);
  expect(screen.getByRole("status")).toHaveTextContent("");
  expect(save()).not.toHaveAttribute("aria-disabled", "true");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([expect.objectContaining({ name: "Metaxa 12 Stars", photos: [key], mainPhoto: key })]);
});

test("without a photo the form offers to add one from the photo library", async () => {
  fakeBrowserPhotos();
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto(key, received));
  const { person } = renderPage();

  await person.click(await screen.findByRole("button", { name: "Foto hinzufügen" }));
  await person.upload(screen.getByLabelText("Foto hinzufügen"), aPhoto());

  expect(await screen.findByRole("img", { name: "Dein Foto der Flasche" })).toHaveAttribute("src", "blob:preview-1");
  await waitFor(() => {
    expect(received).toHaveLength(1);
  });
});

test("Foto ersetzen swaps the photo for another before saving", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto(key));
  const added: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), added));
  await act(() => takeNewBottlePhoto(aPhoto("first.jpg")));
  const { person } = renderPage();

  await person.upload(await screen.findByLabelText("Foto ersetzen"), aPhoto("second.jpg"));

  expect(await screen.findByRole("img", { name: "Dein Foto der Flasche" })).toHaveAttribute("src", "blob:preview-2");
  expect(screen.getByRole("button", { name: "Foto ersetzen" })).toBeVisible();
});

test("a file that is no photo is refused with a clear German message, and the Bottle can still be saved without it", async () => {
  fakeBrowserPhotos({ readable: false });
  server.use(bottleHandlers.refusesPhoto("photos.unsupported-format"));
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), received));
  await act(() => takeNewBottlePhoto(new File(["%PDF"], "label.pdf", { type: "application/pdf" })));
  const { person, router } = renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Diese Datei ist kein Foto im Format JPEG, PNG oder WebP. Wähle bitte ein anderes Bild.",
  );
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Monkey 47");
  await chooseSpiritCategory(person, "Gin");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([expect.objectContaining({ photos: [], mainPhoto: null })]);
});
