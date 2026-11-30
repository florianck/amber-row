import type { Connection } from "../../../components/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { BottlePage } from "../BottlePage";

export const menuPageSlot = {
  Button: ({ connection }: { connection: Connection }) => (
    <button type="button" aria-disabled={connection.offline} aria-describedby={connection.describedBy}>
      Kartenseite
    </button>
  ),
  hint: <p>Hinweis zur Kartenseite</p>,
};

export function renderBottlePage() {
  return renderWithProviders(<BottlePage bottleId="b1" menuPage={menuPageSlot} />, { path: "/bottles/b1" });
}
