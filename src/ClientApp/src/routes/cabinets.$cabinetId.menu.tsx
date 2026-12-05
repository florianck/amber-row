import { createFileRoute } from "@tanstack/react-router";
import { MenuSharing } from "../features/menus/MenuSharing";
import { menuQueries } from "../features/menus/menuQueries";
import { cachedFirst } from "../state/cachedFirst";

export const Route = createFileRoute("/cabinets/$cabinetId/menu")({
  loader: async ({ context, params }) => {
    await Promise.all([
      cachedFirst(context.queryClient, menuQueries.detail(params.cabinetId)),
      cachedFirst(context.queryClient, menuQueries.link(params.cabinetId)),
    ]);
  },
  component: Sharing,
});

function Sharing() {
  const { cabinetId } = Route.useParams();
  return <MenuSharing cabinetId={cabinetId} />;
}
