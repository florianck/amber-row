import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { TastingNotFound } from "../features/tastings/TastingNotFound";
import { TastingPage } from "../features/tastings/TastingPage";
import { openTasting } from "../features/tastings/openTasting";

export const Route = createFileRoute("/tastings/$tastingId")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openTasting(context.queryClient, params.tastingId),
  notFoundComponent: TastingNotFound,
  component: Tasting,
});

function Tasting() {
  const { tastingId } = Route.useParams();
  return <TastingPage tastingId={tastingId} />;
}
