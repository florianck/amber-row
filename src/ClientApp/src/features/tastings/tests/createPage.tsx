import type { QueryClient } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ListedBottle, TastingAllowance } from "../../../apiClient/generated/data-contracts";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../../bottles/bottleHandlers";
import { CreatePage } from "../CreatePage";
import { aTastingAllowance, tastingHandlers } from "../tastingHandlers";
import { aWhisky } from "./byHandPage";

export const whiskies = (count: number) => Array.from({ length: count }, (_, index) => aWhisky(`Whisky ${index + 1}`));

export function openCreate(
  bottles: ListedBottle[] = whiskies(4),
  allowance: TastingAllowance | "unreachable" = aTastingAllowance(),
  queryClient?: QueryClient,
) {
  server.use(
    bottleHandlers.list("c1", bottles),
    allowance === "unreachable"
      ? http.get("*/api/tastings/allowance", () => HttpResponse.error())
      : tastingHandlers.allowance(allowance),
  );
  const shown = renderWithProviders(<CreatePage cabinetId="c1" />, {
    path: "/tastings/new?cabinet=c1",
    ...(queryClient === undefined ? {} : { queryClient }),
  });
  return shown;
}

export async function showCreate(...args: Parameters<typeof openCreate>) {
  const shown = openCreate(...args);
  await screen.findByRole("heading", {
    level: 1,
    name: "Neues Whisky-Tasting",
  });
  return shown;
}

export const tiles = () => screen.queryAllByRole("radio");

export const tile = (count: number) => screen.getByRole("radio", { name: String(count) });

export const submitButton = () => screen.getByRole("button", { name: "Tasting vorschlagen" });

export const wishField = () => screen.getByRole("textbox", { name: "Wunsch für den Abend (optional)" });
