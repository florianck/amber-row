import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { AddBottleButton } from "../AddBottleButton";
import { bottleHandlers } from "../bottleHandlers";
import { storedNewBottlePhotos } from "../newBottlePhotos";
import { aPhoto, fakeBrowserPhotos } from "./fakePhotos";

test("＋ opens a sheet offering the camera, the photo library or going on without a photo", async () => {
  const { person } = renderWithProviders(<AddBottleButton cabinetId="c1" />);

  await person.click(await screen.findByRole("button", { name: "Flasche hinzufügen" }));

  const sheet = await screen.findByRole("dialog", { name: "Flasche hinzufügen" });
  expect(sheet).toHaveAccessibleDescription("Ein Foto der ganzen Flasche genügt. Amber Row füllt den Rest aus.");
  expect(within(sheet).getByRole("link", { name: /^Foto aufnehmen\s?Empfohlen$/u })).toHaveAttribute(
    "href",
    "/bottles/new/camera?cabinet=c1",
  );
  expect(
    within(sheet).getByRole("button", { name: /^Aus Fotos wählen\s?Bis zu drei vorhandene Bilder$/u }),
  ).toBeEnabled();
  expect(
    within(sheet).getByRole("link", { name: /^Ohne Foto fortfahren\s?Alles von Hand eintragen$/u }),
  ).toHaveAttribute("href", "/bottles/new?cabinet=c1");
});

test("the sheet closes again with Escape", async () => {
  const { person } = renderWithProviders(<AddBottleButton cabinetId="c1" />);
  await person.click(await screen.findByRole("button", { name: "Flasche hinzufügen" }));
  await screen.findByRole("dialog", { name: "Flasche hinzufügen" });

  await person.keyboard("{Escape}");

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("photos chosen from the library open the form for the Cabinet while they upload", async () => {
  fakeBrowserPhotos();
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef", received));
  const { person, router } = renderWithProviders(<AddBottleButton cabinetId="c1" />);
  await person.click(await screen.findByRole("button", { name: "Flasche hinzufügen" }));
  const sheet = await screen.findByRole("dialog", { name: "Flasche hinzufügen" });

  await person.click(within(sheet).getByRole("button", { name: /^Aus Fotos wählen/u }));
  await person.upload(within(sheet).getByLabelText("Aus Fotos wählen"), [aPhoto("front.jpg"), aPhoto("back.jpg")]);

  await waitFor(() => {
    expect(router.state.location.href).toBe("/bottles/new?cabinet=c1");
  });
  await waitFor(() => {
    expect(received).toHaveLength(2);
  });
  expect(storedNewBottlePhotos().photos).toHaveLength(2);
});
