import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { BottleNotFound } from "../features/bottles/BottleNotFound";
import { BottlePage } from "../features/bottles/BottlePage";
import { openBottle } from "../features/bottles/openBottle";

export const Route = createFileRoute("/bottles/$bottleId")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openBottle(context.queryClient, params.bottleId),
  notFoundComponent: BottleNotFound,
  component: Bottle,
});

function Bottle() {
  const { bottleId } = Route.useParams();
  return <BottlePage bottleId={bottleId} />;
}
