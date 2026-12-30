import { screen } from "@testing-library/react";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { TastingPage } from "../TastingPage";
import { aTasting, tastingHandlers } from "../tastingHandlers";

export async function showTasting(tasting: Tasting = aTasting()) {
  server.use(tastingHandlers.detail(tasting));
  const shown = renderWithProviders(
    <>
      <TastingPage tastingId={tasting.id} />
      <Toasts />
    </>,
    { path: `/tastings/${tasting.id}` },
  );
  await screen.findByRole("heading", { level: 1, name: tasting.title });
  return shown;
}

export function lineUp() {
  return screen.getAllByRole("listitem").filter((row) => row.closest("ol") !== null);
}
