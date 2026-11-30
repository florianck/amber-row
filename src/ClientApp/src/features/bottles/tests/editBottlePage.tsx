import { act, screen } from "@testing-library/react";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { Toasts } from "../../../components/toast";
import { createReducerStore } from "../../../state/createReducerStore";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { aCabinet, cabinetHandlers } from "../../cabinets/cabinetHandlers";
import { EditBottlePage } from "../EditBottlePage";
import { aBottle, bottleHandlers } from "../bottleHandlers";

const suggestions = createReducerStore(
  (_: SuggestedFields | null, next: SuggestedFields | null) => next,
  null as SuggestedFields | null,
);

let fill: ((fields: SuggestedFields) => void) | null = null;

function AutofilledEditPage() {
  const suggested = suggestions.useSelector((fields) => fields);
  return (
    <EditBottlePage
      bottleId="b1"
      autofill={{
        control: <p>Autofill-Knopf</p>,
        suggested,
        suggestionsFor: (filler) => {
          fill = filler;
        },
      }}
    />
  );
}

export function renderEdit(overrides: Parameters<typeof aBottle>[0] = {}) {
  const bottle = aBottle({ id: "b1", cabinetId: "c1", ...overrides });
  const received: unknown[] = [];
  fill = null;
  suggestions.reset();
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
        <AutofilledEditPage />
      </>,
      { path: "/bottles/b1/edit" },
    ),
  };
}

export function suggest(fields: SuggestedFields) {
  act(() => {
    suggestions.dispatch(fields);
    fill?.(fields);
  });
}

export const save = () => screen.getByRole("button", { name: "Speichern" });
