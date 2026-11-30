import { screen } from "@testing-library/react";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { aCabinet, cabinetHandlers } from "../../cabinets/cabinetHandlers";
import { EditBottlePage } from "../EditBottlePage";
import { aBottle, bottleHandlers } from "../bottleHandlers";

export function renderEdit(overrides: Parameters<typeof aBottle>[0] = {}) {
  const bottle = aBottle({ id: "b1", cabinetId: "c1", ...overrides });
  const received: unknown[] = [];
  server.use(
    bottleHandlers.detail(bottle),
    bottleHandlers.edits(bottle, received),
    cabinetHandlers.list([aCabinet({ id: "c1", name: "Zuhause" }), aCabinet({ id: "c2", name: "Büro" })]),
  );
  return {
    received,
    ...renderWithProviders(
      <>
        <Toasts />
        <EditBottlePage bottleId="b1" />
      </>,
      { path: "/bottles/b1/edit" },
    ),
  };
}

export const save = () => screen.getByRole("button", { name: "Speichern" });
