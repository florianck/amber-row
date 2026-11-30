import { createFileRoute } from "@tanstack/react-router";
import { GuestMenu } from "../features/menus/GuestMenu";
import { MenuNotFound } from "../features/menus/MenuNotFound";
import { openMenu } from "../features/menus/openMenu";

interface MenuSearch {
  spiritCategory?: string | undefined;
}

// Printed QR codes point to this route, so it is permanent: never rename it, or keep a redirect forever (ADR-0005).
export const Route = createFileRoute("/menu/$cabinetId")({
  validateSearch: (search: Record<string, unknown>): MenuSearch =>
    typeof search["spiritCategory"] === "string" ? { spiritCategory: search["spiritCategory"] } : {},
  loader: async ({ context, params }) => {
    await openMenu(context.queryClient, params.cabinetId);
  },
  notFoundComponent: MenuNotFound,
  component: Menu,
});

function Menu() {
  const { cabinetId } = Route.useParams();
  const { spiritCategory } = Route.useSearch();
  return <GuestMenu cabinetId={cabinetId} spiritCategory={spiritCategory} />;
}
