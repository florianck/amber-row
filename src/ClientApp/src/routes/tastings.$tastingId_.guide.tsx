import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { GuidePage } from "../features/tastings/GuidePage";
import { TastingNotFound } from "../features/tastings/TastingNotFound";
import { requestedDram } from "../features/tastings/guideStep";
import { openTasting } from "../features/tastings/openTasting";

export const Route = createFileRoute("/tastings/$tastingId_/guide")({
  validateSearch: (search: Record<string, unknown>): { dram: number } => ({ dram: requestedDram(search["dram"]) }),
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openTasting(context.queryClient, params.tastingId),
  notFoundComponent: TastingNotFound,
  component: Guide,
});

function Guide() {
  const { tastingId } = Route.useParams();
  const { dram } = Route.useSearch();
  return <GuidePage tastingId={tastingId} dram={dram} />;
}
