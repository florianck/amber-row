import { screen, within } from "@testing-library/react";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { LineUpPage } from "../LineUpPage";
import { aDram, aTasting, tastingHandlers } from "../tastingHandlers";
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

export async function showLineUp(tasting: Tasting = three()) {
  server.use(tastingHandlers.detail(tasting));
  const shown = renderWithProviders(
    <>
      <LineUpPage tastingId={tasting.id} />
      <Toasts />
    </>,
    { path: `/tastings/${tasting.id}/line-up` },
  );
  await screen.findByRole("heading", { level: 1, name: "Reihenfolge ändern" });
  return shown;
}

export const names = () => lineUp().map((row) => within(row).getByText(/^(?:Arran|Bowmore|Caol Ila)$/u).textContent);
export const button = (name: string) => screen.getByRole("button", { name });
export const save = () => button("Speichern");
export const threadGoes = () => screen.queryByText(/entfällt der Einleitungstext/u);
