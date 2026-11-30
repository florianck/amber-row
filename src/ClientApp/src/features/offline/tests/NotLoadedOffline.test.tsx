import { onlineManager } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { NotLoadedOffline } from "../NotLoadedOffline";

const unreachable = new TypeError("Failed to fetch");

test("offline, a page that was never loaded says so instead of failing", async () => {
  onlineManager.setOnline(false);

  renderWithProviders(<NotLoadedOffline error={unreachable} reset={vi.fn<() => void>()} />);

  expect(await screen.findByRole("heading", { name: "Offline nicht verfügbar" })).toBeVisible();
  expect(
    screen.getByText(
      "Diese Seite war noch nicht geladen, als du zuletzt online warst. Sobald du wieder Verbindung hast, geht es weiter.",
    ),
  ).toBeVisible();
});

test("trying again loads the page anew", async () => {
  onlineManager.setOnline(false);
  const { person, router } = renderWithProviders(<NotLoadedOffline error={unreachable} reset={vi.fn<() => void>()} />);
  const invalidate = vi.spyOn(router, "invalidate");

  await person.click(await screen.findByRole("button", { name: "Erneut versuchen" }));

  expect(invalidate).toHaveBeenCalledOnce();
});

test("online, a failure is shown as the error it is", async () => {
  renderWithProviders(<NotLoadedOffline error={new Error("Kaputt")} reset={vi.fn<() => void>()} />);

  expect(await screen.findByText("Something went wrong!")).toBeVisible();
  expect(screen.queryByText("Offline nicht verfügbar")).not.toBeInTheDocument();
});
