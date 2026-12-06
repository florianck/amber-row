import { onlineManager } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { NotLoadedOffline } from "../NotLoadedOffline";

test("offline, a page that was never loaded says so instead of failing", async () => {
  onlineManager.setOnline(false);

  renderWithProviders(<NotLoadedOffline />);

  expect(await screen.findByRole("heading", { name: "Offline nicht verfügbar" })).toBeVisible();
  expect(
    screen.getByText(
      "Diese Seite war noch nicht geladen, als du zuletzt online warst. Sobald du wieder Verbindung hast, geht es weiter.",
    ),
  ).toBeVisible();
});

test("trying again loads the page anew", async () => {
  onlineManager.setOnline(false);
  const { person, router } = renderWithProviders(<NotLoadedOffline />);
  const invalidate = vi.spyOn(router, "invalidate");

  await person.click(await screen.findByRole("button", { name: "Erneut versuchen" }));

  expect(invalidate).toHaveBeenCalledOnce();
});

test("online, a page that failed to load says so in German and offers to try again", async () => {
  const { person, router } = renderWithProviders(<NotLoadedOffline />);
  const invalidate = vi.spyOn(router, "invalidate");

  expect(await screen.findByRole("heading", { name: "Das hat nicht geklappt" })).toBeVisible();
  expect(
    screen.getByText(
      "Die Seite ließ sich gerade nicht laden. Bei schwacher Verbindung hilft es oft, es noch einmal zu versuchen.",
    ),
  ).toBeVisible();
  expect(screen.queryByText("Offline nicht verfügbar")).not.toBeInTheDocument();
  await person.click(screen.getByRole("button", { name: "Erneut versuchen" }));

  expect(invalidate).toHaveBeenCalledOnce();
});
