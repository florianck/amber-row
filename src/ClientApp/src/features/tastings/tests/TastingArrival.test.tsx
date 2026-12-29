import { MutationObserver } from "@tanstack/react-query";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { followSuggestion } from "../suggestion";
import { aTasting, tastingHandlers } from "../tastingHandlers";
import { tastingMutations } from "../tastingMutations";
import { showTasting } from "./tastingPage";

const arriving = () => document.querySelector("[data-arriving]");

async function suggest() {
  server.use(tastingHandlers.suggests(aTasting()));
  const queryClient = createTestQueryClient();
  const arrived = vi.fn<(tastingId: string) => void>();
  const leave = followSuggestion(queryClient, arrived);
  const observer = new MutationObserver(queryClient, tastingMutations.suggest(queryClient));
  observer.mutate({ cabinetId: "c1", wanted: { bottleCount: 2, tasters: 4 } }).catch(() => {});
  await waitFor(() => {
    expect(arrived).toHaveBeenCalledWith("t1");
  });
  leave();
}

test("a new suggestion appears in turn, once, with the focus on its title", async () => {
  await suggest();

  await showTasting(aTasting());

  const title = screen.getByRole("heading", { level: 1 });
  expect(title).toHaveFocus();
  expect(arriving()).toContainElement(title);
  const turns = [...document.querySelectorAll<HTMLElement>("[style*='--arrive']")].map((part) =>
    part.style.getPropertyValue("--arrive"),
  );
  expect(turns.toSorted()).toEqual(["0", "1", "2", "3", "4"]);

  cleanup();
  await showTasting(aTasting());
  expect(arriving()).toBeNull();
  expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
});

test("a Tasting that was there already just shows", async () => {
  await showTasting(aTasting());

  expect(arriving()).toBeNull();
});
