import { screen, within } from "@testing-library/react";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../../bottles/bottleHandlers";
import { LineUpPage } from "../LineUpPage";
import { aDram, aTasting, tastingHandlers } from "../tastingHandlers";
import { aWhisky } from "./byHandPage";
import { lineUp } from "./tastingPage";

export const three = (overrides: Partial<Tasting> = {}) =>
  aTasting({
    drams: [
      aDram({ id: "d1", bottleId: "b1", name: "Arran" }),
      aDram({ id: "d2", bottleId: "b2", name: "Bowmore" }),
      aDram({ id: "d3", bottleId: "b3", name: "Caol Ila" }),
    ],
    ...overrides,
  });

const named = (id: string, name: string) => aWhisky(name, { id });

export const cabinet = [
  named("b1", "Arran"),
  aWhisky("Nikka", { id: "b7", offMenu: true }),
  named("b2", "Bowmore"),
  named("b3", "Caol Ila"),
  named("b4", "Dalwhinnie"),
  aWhisky("Gin", { id: "b8", spiritCategory: "gin" }),
  aWhisky("Edradour", { id: "b5", finished: true }),
  named("b6", "Fettercairn"),
];

export async function showLineUp(tasting: Tasting = three(), bottles = cabinet) {
  server.use(tastingHandlers.detail(tasting), bottleHandlers.list(tasting.cabinetId, bottles));
  const shown = renderWithProviders(
    <>
      <LineUpPage tastingId={tasting.id} />
      <Toasts />
    </>,
    { path: `/tastings/${tasting.id}/line-up` },
  );
  await screen.findByRole("heading", { level: 1, name: "Flaschen und Reihenfolge" });
  return shown;
}

export const names = () => lineUp().map((row) => within(row).getByText(/^(?:Arran|Bowmore|Caol Ila)$/u).textContent);
export const button = (name: string) => screen.getByRole("button", { name });
export const save = () => button("Speichern");
export const threadGoes = () => screen.queryByText(/entfällt der Einleitungstext/u);
