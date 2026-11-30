import { screen, within } from "@testing-library/react";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { NewBottlePage } from "../NewBottlePage";

export function renderPage() {
  return renderWithProviders(
    <>
      <Toasts />
      <NewBottlePage cabinetId="c1" cabinetName="Zuhause" />
    </>,
    { path: "/bottles/new?cabinet=c1" },
  );
}

export async function chooseSpiritCategory(person: ReturnType<typeof renderPage>["person"], category: string) {
  await person.click(await screen.findByRole("button", { name: /^Spirituosenart/u }));
  const sheet = await screen.findByRole("dialog", { name: "Spirituosenart" });
  await person.click(within(sheet).getByRole("button", { name: category }));
}

export const save = () => screen.getByRole("button", { name: "Speichern" });
