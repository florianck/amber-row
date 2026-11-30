import { act, screen, within } from "@testing-library/react";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { Toasts } from "../../../components/toast";
import { createReducerStore } from "../../../state/createReducerStore";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { NewBottlePage } from "../NewBottlePage";

const suggestions = createReducerStore(
  (_: SuggestedFields | null, next: SuggestedFields | null) => next,
  null as SuggestedFields | null,
);

let fill: ((fields: SuggestedFields) => void) | null = null;

function AutofilledPage() {
  const suggested = suggestions.useSelector((fields) => fields);
  return (
    <NewBottlePage
      cabinetId="c1"
      cabinetName="Zuhause"
      autofill={{
        panel: <p>Autofill-Panel</p>,
        suggested,
        suggestionsFor: (filler) => {
          fill = filler;
        },
      }}
    />
  );
}

export function renderPage() {
  fill = null;
  return renderWithProviders(
    <>
      <Toasts />
      <AutofilledPage />
    </>,
    { path: "/bottles/new?cabinet=c1" },
  );
}

export function suggest(fields: SuggestedFields) {
  act(() => {
    suggestions.dispatch(fields);
    fill?.(fields);
  });
}

export async function chooseSpiritCategory(person: ReturnType<typeof renderPage>["person"], category: string) {
  await person.click(await screen.findByRole("button", { name: /^Spirituosenart/u }));
  const sheet = await screen.findByRole("dialog", { name: "Spirituosenart" });
  await person.click(within(sheet).getByRole("button", { name: category }));
}

export const save = () => screen.getByRole("button", { name: "Speichern" });
