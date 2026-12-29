import { act, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { takeNewBottlePhotos } from "../newBottlePhotos";
import { aPhoto, deferred, fakeBrowserPhotos, firstPhotoSize, racingUploads, storedAs } from "./fakePhotos";
import { chooseSpiritCategory, renderPage, save, startReading } from "./newBottlePage";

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

function keysInOrder() {
  let next = 0;
  const keys = ["front-key", "back-key", "detail-key", "fourth-key"];
  server.use(
    http.post("*/api/photos", () => {
      const stored = keys[next] ?? "unused";
      next += 1;
      return HttpResponse.json({ key: stored }, { status: 201 });
    }),
  );
}

const photoArea = () => screen.getByRole("region", { name: "Fotos" });

async function fillTheRequiredFields(person: ReturnType<typeof renderPage>["person"]) {
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Metaxa 12 Stars");
  await chooseSpiritCategory(person, "Brandy & Cognac");
}

test("the form opens with the photo while it uploads, and saving waits for the upload", async () => {
  fakeBrowserPhotos();
  const answerTheUpload = uploadAnsweredLater();
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), received));
  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhotos([aPhoto()]);
  });
  const { person, router } = renderPage();

  expect(await screen.findByRole("img", { name: "Dein Foto 1 der Flasche" })).toHaveAttribute("src", "blob:preview-1");
  expect(within(photoArea()).getByRole("status")).toHaveTextContent("Foto wird hochgeladen …");
  await fillTheRequiredFields(person);
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(save()).toHaveAccessibleDescription("Warte, bis das Foto hochgeladen ist.");

  answerTheUpload();
  await act(() => taking);
  expect(within(photoArea()).queryByRole("status")).not.toBeInTheDocument();
  expect(save()).not.toHaveAttribute("aria-disabled", "true");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([expect.objectContaining({ name: "Metaxa 12 Stars", photos: [key], mainPhoto: key })]);
});

test("each photo shows its own upload, and saving waits until the last one is up", async () => {
  fakeBrowserPhotos({ jpegSizes: [firstPhotoSize, 700_000] });
  const { handler, answerTheFirst } = racingUploads(storedAs("front-key"), storedAs("back-key"));
  server.use(handler);
  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg")]);
  });
  const { person } = renderPage();
  const back = await screen.findByRole("listitem", { name: "Foto 2" });

  await waitFor(() => {
    expect(within(back).queryByRole("status")).not.toBeInTheDocument();
  });
  expect(within(screen.getByRole("listitem", { name: "Foto 1" })).getByRole("status")).toHaveTextContent(
    "Foto wird hochgeladen …",
  );
  await fillTheRequiredFields(person);
  expect(save()).toHaveAttribute("aria-disabled", "true");

  answerTheFirst();
  await act(() => taking);

  expect(save()).not.toHaveAttribute("aria-disabled", "true");
});

test("without a photo the form offers to add up to three from the photo library", async () => {
  fakeBrowserPhotos();
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto(key, received));
  const { person } = renderPage();

  await person.click(await screen.findByRole("button", { name: "Foto hinzufügen" }));
  await person.upload(screen.getByLabelText("Foto hinzufügen"), [aPhoto("front.jpg"), aPhoto("back.jpg")]);

  expect(await screen.findByRole("img", { name: "Dein Foto 1 der Flasche" })).toHaveAttribute("src", "blob:preview-1");
  expect(screen.getByRole("img", { name: "Dein Foto 2 der Flasche" })).toHaveAttribute("src", "blob:preview-2");
  await waitFor(() => {
    expect(received).toHaveLength(2);
  });
});

test("the Owner adds, stars and removes photos before saving, and the Bottle is saved with the starred Main Photo", async () => {
  fakeBrowserPhotos();
  keysInOrder();
  const added: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), added));
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg")]));
  const { person, router } = renderPage();

  await person.upload(await screen.findByLabelText("Foto hinzufügen"), [aPhoto("back.jpg"), aPhoto("detail.jpg")]);
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })).not.toHaveAttribute("aria-disabled", "true");
  });
  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByLabelText("Foto hinzufügen")).not.toBeInTheDocument();
  await person.click(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" }));
  await person.click(screen.getByRole("button", { name: "Foto 3 entfernen" }));

  expect(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("img", { name: "Dein Foto 3 der Flasche" })).not.toBeInTheDocument();
  await fillTheRequiredFields(person);
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(added).toEqual([expect.objectContaining({ photos: ["front-key", "back-key"], mainPhoto: "back-key" })]);
});

test("removing the Main Photo makes the next photo the Main Photo", async () => {
  fakeBrowserPhotos();
  keysInOrder();
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg")]));
  const { person } = renderPage();

  await person.click(await screen.findByRole("button", { name: "Foto 1 entfernen" }));

  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("img", { name: "Dein Foto 1 der Flasche" })).toHaveAttribute("src", "blob:preview-2");
});

test("photos beyond three are refused with a clear German message", async () => {
  fakeBrowserPhotos();
  keysInOrder();
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg")]));
  const { person } = renderPage();

  await screen.findByRole("img", { name: "Dein Foto 2 der Flasche" });
  expect(within(photoArea()).getByRole("button", { name: "Foto hinzufügen" })).toBeVisible();
  await person.upload(await screen.findByLabelText("Foto hinzufügen"), [aPhoto("detail.jpg"), aPhoto("fourth.jpg")]);

  expect(await within(photoArea()).findByRole("alert")).toHaveTextContent("Eine Flasche hat höchstens drei Fotos.");
  expect(screen.getAllByRole("img", { name: /^Dein Foto \d der Flasche$/u })).toHaveLength(3);
});

test("a file that is no photo is refused with its own German message, and the Bottle is saved without it", async () => {
  fakeBrowserPhotos({ readable: false });
  server.use(bottleHandlers.refusesPhoto("photos.unsupported-format"));
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), received));
  await act(() => takeNewBottlePhotos([new File(["%PDF"], "label.pdf", { type: "application/pdf" })]));
  const { person, router } = renderPage();

  expect(await within(await screen.findByRole("listitem", { name: "Foto 1" })).findByRole("alert")).toHaveTextContent(
    "Diese Datei ist kein Foto im Format JPEG, PNG oder WebP. Wähle bitte ein anderes Bild.",
  );
  expect(screen.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-disabled", "true");
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Monkey 47");
  await chooseSpiritCategory(person, "Gin");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([expect.objectContaining({ photos: [], mainPhoto: null })]);
});

test("while Autofill reads, the label-reading animation covers the photos", async () => {
  fakeBrowserPhotos();
  keysInOrder();
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg")]));
  renderPage();
  await screen.findByRole("img", { name: "Dein Foto 2 der Flasche" });
  expect(photoArea()).toHaveAttribute("data-reading", "false");

  startReading();

  expect(photoArea()).toHaveAttribute("data-reading", "true");
});
