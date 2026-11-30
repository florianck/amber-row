import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { AddBottleButton } from "../AddBottleButton";

test("＋ opens a sheet offering a photo or going on without one", async () => {
  const { person } = renderWithProviders(<AddBottleButton cabinetId="c1" />);

  await person.click(await screen.findByRole("button", { name: "Flasche hinzufügen" }));

  const sheet = await screen.findByRole("dialog", { name: "Flasche hinzufügen" });
  expect(sheet).toHaveAccessibleDescription("Ein Foto der ganzen Flasche genügt. Amber Row füllt den Rest aus.");
  expect(within(sheet).getByRole("button", { name: /^Foto aufnehmen\s?Bald verfügbar$/u })).toBeDisabled();
  expect(within(sheet).getByRole("button", { name: /^Aus Fotos wählen\s?Bald verfügbar$/u })).toBeDisabled();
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
