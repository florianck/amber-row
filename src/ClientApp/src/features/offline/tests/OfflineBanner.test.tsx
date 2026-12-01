import { onlineManager } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { OfflineBanner } from "../OfflineBanner";

function aClientThatLoadedTheCabinets() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["cabinets", "list"], ["Zuhause"], { updatedAt: Date.parse("2026-11-29T12:00:00Z") });
  return queryClient;
}

test("offline, the banner says how old the data is", async () => {
  onlineManager.setOnline(false);

  renderWithProviders(<OfflineBanner />, { queryClient: aClientThatLoadedTheCabinets() });

  expect(await screen.findByRole("status")).toHaveTextContent(/^Offline – Stand vom 29\.11\.2026, \d\d:\d\d$/u);
});

test("online, there is no banner", async () => {
  renderWithProviders(
    <>
      <OfflineBanner />
      <p>page</p>
    </>,
    { queryClient: aClientThatLoadedTheCabinets() },
  );

  await screen.findByText("page");
  expect(screen.queryByText(/Offline/u)).not.toBeInTheDocument();
});

test("the banner comes and goes with the connection", async () => {
  renderWithProviders(<OfflineBanner />, { queryClient: aClientThatLoadedTheCabinets() });

  act(() => {
    onlineManager.setOnline(false);
  });
  expect(await screen.findByText(/Offline – Stand vom/u)).toBeVisible();
  act(() => {
    onlineManager.setOnline(true);
  });
  expect(screen.queryByText(/Offline – Stand vom/u)).not.toBeInTheDocument();
});

test("offline without any data of an Owner, there is no banner", async () => {
  onlineManager.setOnline(false);

  renderWithProviders(
    <>
      <OfflineBanner />
      <p>page</p>
    </>,
  );

  await screen.findByText("page");
  expect(screen.queryByText(/Offline/u)).not.toBeInTheDocument();
});

test("the date follows data loaded later", async () => {
  const queryClient = aClientThatLoadedTheCabinets();
  onlineManager.setOnline(false);
  renderWithProviders(<OfflineBanner />, { queryClient });
  await screen.findByText(/29\.11\.2026/u);

  act(() => {
    queryClient.setQueryData(["bottles", "list", "zuhause"], ["Laphroaig"], {
      updatedAt: Date.parse("2026-11-30T12:00:00Z"),
    });
  });

  expect(await screen.findByText(/Stand vom 30\.11\.2026/u)).toBeVisible();
});

test("the banner's live region stays in the page, so going offline is announced", async () => {
  renderWithProviders(<OfflineBanner />, { queryClient: aClientThatLoadedTheCabinets() });
  const region = await screen.findByRole("status", { name: "Verbindung" });
  expect(region).toBeEmptyDOMElement();

  act(() => {
    onlineManager.setOnline(false);
  });

  expect(screen.getByRole("status")).toBe(region);
  expect(region).toHaveTextContent(/^Offline – Stand vom/u);
});
