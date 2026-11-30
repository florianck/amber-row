import { createFileRoute } from "@tanstack/react-router";
import { CabinetBottles } from "../features/bottles/CabinetBottles";
import { bottleQueries } from "../features/bottles/bottleQueries";

export const Route = createFileRoute("/cabinets/$cabinetId/")({
  loader: ({ context, params }) => context.queryClient.query(bottleQueries.list(params.cabinetId)),
  component: Bottles,
});

function Bottles() {
  const { cabinetId } = Route.useParams();
  return <CabinetBottles cabinetId={cabinetId} />;
}
