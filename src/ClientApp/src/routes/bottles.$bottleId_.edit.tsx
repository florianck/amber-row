import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { BottleNotFound } from "../features/bottles/BottleNotFound";
import { EditBottlePage } from "../features/bottles/EditBottlePage";
import { openBottle } from "../features/bottles/openBottle";

export const Route = createFileRoute("/bottles/$bottleId_/edit")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openBottle(context.queryClient, params.bottleId),
  notFoundComponent: BottleNotFound,
  component: EditBottle,
});

function EditBottle() {
  const { bottleId } = Route.useParams();
  return <EditBottlePage bottleId={bottleId} />;
}
