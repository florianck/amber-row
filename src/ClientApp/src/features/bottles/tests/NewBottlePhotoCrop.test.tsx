import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { takeNewBottlePhotos } from "../newBottlePhotos";
import { fakeCropLayout } from "./fakeCropLayout";
import { aPhoto, deferred, fakeBrowserPhotos, refusedAs } from "./fakePhotos";
import { chooseSpiritCategory, renderPage, save } from "./newBottlePage";

type Person = ReturnType<typeof renderPage>["person"];

const [frontSize, backSize, thirdSize] = [800_000, 700_000, 600_000];

const storedAs = (key: string) => () => Promise.resolve(HttpResponse.json({ key }, { status: 201 }));

function answeredLater(answer: () => Response | Promise<Response>) {
  const answered = deferred();
  return {
    answer: async () => {
      await answered.promise;
      return answer();
    },
    release: answered.resolve,
  };
}

function uploadsAnsweredBySize(answers: Record<number, () => Promise<Response>>) {
  server.use(
    http.post("*/api/photos", async ({ request }) => {
      const upload = (await request.formData()).get("photo");
      const answer = answers[upload === null || typeof upload === "string" ? 0 : upload.size];
      return answer === undefined ? HttpResponse.error() : answer();
    }),
  );
}

function frontAndBackThenTheCrop(crop: () => Response) {
  fakeBrowserPhotos({ width: 4000, height: 3000, jpegSizes: [frontSize, backSize, thirdSize] });
  fakeCropLayout({ width: 4000, height: 3000 });
  const later = answeredLater(crop);
  uploadsAnsweredBySize({
    [frontSize]: storedAs("front-key"),
    [backSize]: storedAs("back-key"),
    [thirdSize]: later.answer,
  });
  return later.release;
}

const croppedAs = (key: string) => () => HttpResponse.json({ key }, { status: 201 });

const slot = (position: number) => screen.getByRole("listitem", { name: `Foto ${String(position)}` });

async function cropTheSecondPhoto(person: Person) {
  await person.click(await screen.findByRole("button", { name: "Foto 2 zuschneiden" }));
  const step = await screen.findByRole("dialog", { name: "Foto zuschneiden" });
  const photo = await within(step).findByRole("img", { name: "Dein Foto 2 der Flasche" });
  expect(photo).toHaveAttribute("src", "blob:preview-2");
  fireEvent.load(photo);
  const apply = within(step).getByRole("button", { name: "Übernehmen" });
  await waitFor(() => {
    expect(apply).not.toHaveAttribute("aria-disabled", "true");
  });
  await person.click(apply);
}

async function fillTheRequiredFields(person: Person) {
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Metaxa 12 Stars");
  await chooseSpiritCategory(person, "Brandy & Cognac");
}

test("only a stored photo offers Zuschneiden", async () => {
  fakeBrowserPhotos({ jpegSizes: [frontSize, backSize, thirdSize] });
  const front = answeredLater(storedAs("front-key"));
  uploadsAnsweredBySize({
    [frontSize]: front.answer,
    [backSize]: storedAs("back-key"),
    [thirdSize]: () => Promise.resolve(refusedAs("photos.too-large")()),
  });
  act(() => {
    void takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg"), aPhoto("detail.jpg")]);
  });
  renderPage();

  expect(await screen.findByRole("button", { name: "Foto 2 zuschneiden" })).toBeVisible();
  await within(slot(3)).findByRole("alert");
  expect(within(slot(3)).getByRole("alert")).toBeVisible();
  expect(within(slot(1)).queryByRole("button", { name: /zuschneiden/u })).not.toBeInTheDocument();
  expect(within(slot(3)).queryByRole("button", { name: /zuschneiden/u })).not.toBeInTheDocument();
  front.release();
});

test("the starred back photo, cropped before saving, stays the Main Photo, and saving waits for its upload", async () => {
  const answerTheCrop = frontAndBackThenTheCrop(croppedAs("cropped-key"));
  const added: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), added));
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg")]));
  const { person, router } = renderPage();
  await person.click(await screen.findByRole("button", { name: "Foto 2 als Hauptfoto" }));
  await fillTheRequiredFields(person);

  await cropTheSecondPhoto(person);

  expect(await within(slot(2)).findByRole("status")).toHaveTextContent("Foto wird hochgeladen …");
  expect(screen.getByRole("img", { name: "Dein Foto 2 der Flasche" })).toHaveAttribute("src", "blob:preview-3");
  expect(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  expect(save()).toHaveAttribute("aria-disabled", "true");
  answerTheCrop();
  await waitFor(() => {
    expect(save()).not.toHaveAttribute("aria-disabled", "true");
  });
  expect(screen.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(added).toEqual([expect.objectContaining({ photos: ["front-key", "cropped-key"], mainPhoto: "cropped-key" })]);
});

test("a crop that cannot be stored leaves the photo as it was and says why on it", async () => {
  const answerTheCrop = frontAndBackThenTheCrop(refusedAs("photos.too-large"));
  const added: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), added));
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg"), aPhoto("back.jpg")]));
  const { person, router } = renderPage();

  await cropTheSecondPhoto(person);
  answerTheCrop();

  expect(await within(slot(2)).findByRole("alert")).toHaveTextContent(
    "Das Foto ist zu groß. Es darf höchstens 4 MB haben.",
  );
  expect(screen.getByRole("img", { name: "Dein Foto 2 der Flasche" })).toHaveAttribute("src", "blob:preview-2");
  expect(within(slot(2)).getByRole("button", { name: "Foto 2 zuschneiden" })).toBeVisible();
  await fillTheRequiredFields(person);
  await person.click(save());
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(added).toEqual([expect.objectContaining({ photos: ["front-key", "back-key"], mainPhoto: "front-key" })]);
});

test("offline, no photo can be cropped", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("front-key"));
  await act(() => takeNewBottlePhotos([aPhoto("front.jpg")]));
  const { person } = renderPage();
  const crop = await screen.findByRole("button", { name: "Foto 1 zuschneiden" });

  goOffline();
  await person.click(crop);

  expect(offlineStateOf(crop)).toEqual(needingConnection);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
