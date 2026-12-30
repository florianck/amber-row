import { screen } from "@testing-library/react";
import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { aListedBottle, bottleHandlers } from "../../bottles/bottleHandlers";
import { ByHandPage } from "../ByHandPage";

export function aWhisky(name: string, overrides: Partial<ListedBottle> = {}): ListedBottle {
  return aListedBottle({
    id: name,
    name,
    spiritCategory: "whisky",
    style: null,
    ageInYears: null,
    alcoholByVolume: null,
    ...overrides,
  });
}

export const threeWhiskies = [aWhisky("Ardbeg"), aWhisky("Balvenie"), aWhisky("Caol Ila")];

export async function showByHand(bottles: ListedBottle[] = threeWhiskies) {
  server.use(bottleHandlers.list("c1", bottles));
  const shown = renderWithProviders(<ByHandPage cabinetId="c1" />, { path: "/tastings/new/by-hand?cabinet=c1" });
  await screen.findByRole("heading", { level: 1, name: "Selbst zusammenstellen" });
  return shown;
}

export const box = (name: string) => screen.getByRole("checkbox", { name: new RegExp(`^${name}`, "u") });

export const submitButton = () => screen.getByRole("button", { name: "Tasting anlegen" });
