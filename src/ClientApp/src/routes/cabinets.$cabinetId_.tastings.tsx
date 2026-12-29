import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { openCabinet } from "../features/cabinets/openCabinet";
import { TastingList } from "../features/tastings/TastingList";
import { tastingQueries } from "../features/tastings/tastingQueries";
import { cachedFirst } from "../state/cachedFirst";

export const Route = createFileRoute("/cabinets/$cabinetId_/tastings")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context, params }) => {
    await openCabinet(context.queryClient, params.cabinetId);
    await cachedFirst(context.queryClient, tastingQueries.list(params.cabinetId));
  },
  notFoundComponent: CabinetNotFound,
  component: Tastings,
});

function Tastings() {
  const { cabinetId } = Route.useParams();
  return <TastingList cabinetId={cabinetId} />;
}
