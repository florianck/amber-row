import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { FavouritePage } from "../features/tastings/FavouritePage";
import { TastingNotFound } from "../features/tastings/TastingNotFound";
import { openTasting } from "../features/tastings/openTasting";

export const Route = createFileRoute("/tastings/$tastingId_/favourite")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openTasting(context.queryClient, params.tastingId),
  notFoundComponent: TastingNotFound,
  component: Favourite,
});

function Favourite() {
  const { tastingId } = Route.useParams();
  return <FavouritePage tastingId={tastingId} />;
}
