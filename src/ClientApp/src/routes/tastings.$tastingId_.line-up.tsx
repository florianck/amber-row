import { createFileRoute, redirect } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { LineUpPage } from "../features/tastings/LineUpPage";
import { TastingNotFound } from "../features/tastings/TastingNotFound";
import { openTasting } from "../features/tastings/openTasting";
import { tastingQueries } from "../features/tastings/tastingQueries";

export const Route = createFileRoute("/tastings/$tastingId_/line-up")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context, params: { tastingId } }) => {
    await openTasting(context.queryClient, tastingId);
    const tasting = context.queryClient.getQueryData(tastingQueries.detail(tastingId).queryKey);
    if (tasting !== undefined && tasting.completedAt !== null) {
      redirect({ to: "/tastings/$tastingId", params: { tastingId }, replace: true, throw: true });
    }
  },
  notFoundComponent: TastingNotFound,
  component: ChangeLineUp,
});

function ChangeLineUp() {
  const { tastingId } = Route.useParams();
  return <LineUpPage tastingId={tastingId} />;
}
