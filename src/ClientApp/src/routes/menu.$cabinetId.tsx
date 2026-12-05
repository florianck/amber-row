import { createFileRoute } from "@tanstack/react-router";
import type { SpiritCategory } from "../apiClient/generated/data-contracts";
import { isSpiritCategory } from "../apiClient/spiritCategories";
import { GuestMenu } from "../features/menus/GuestMenu";
import { MenuNotFound } from "../features/menus/MenuNotFound";
import { openMenu } from "../features/menus/openMenu";
import { type OwnerPreview, ownerPreview } from "../features/menus/ownerPreview";

interface MenuSearch extends OwnerPreview {
  spiritCategory?: SpiritCategory | undefined;
}

// Printed QR codes point to this route, so it is permanent: never rename it, or keep a redirect forever (ADR-0005).
export const Route = createFileRoute("/menu/$cabinetId")({
  validateSearch: (search: Record<string, unknown>): MenuSearch => ({
    ...(isSpiritCategory(search["spiritCategory"]) ? { spiritCategory: search["spiritCategory"] } : {}),
    ...ownerPreview(search),
  }),
  loader: async ({ context, params }) => {
    await openMenu(context.queryClient, params.cabinetId);
  },
  notFoundComponent: MenuNotFound,
  component: Menu,
});

function Menu() {
  const { cabinetId } = Route.useParams();
  const { spiritCategory, preview } = Route.useSearch();
  return <GuestMenu cabinetId={cabinetId} spiritCategory={spiritCategory} preview={preview === true} />;
}
