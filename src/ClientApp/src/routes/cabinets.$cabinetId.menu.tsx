import { createFileRoute } from "@tanstack/react-router";
import { MenuSharing } from "../features/menus/MenuSharing";
import { PrintedMenuComingSoon } from "../features/menus/PrintedMenuComingSoon";
import { menuQueries } from "../features/menus/menuQueries";

export const Route = createFileRoute("/cabinets/$cabinetId/menu")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.query(menuQueries.detail(params.cabinetId)),
      context.queryClient.query(menuQueries.link(params.cabinetId)),
    ]);
  },
  component: Sharing,
});

function Sharing() {
  const { cabinetId } = Route.useParams();
  return <MenuSharing cabinetId={cabinetId} printedMenu={<PrintedMenuComingSoon />} />;
}
