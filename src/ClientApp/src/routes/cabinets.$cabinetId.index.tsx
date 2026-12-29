import { createFileRoute } from "@tanstack/react-router";
import { CabinetBottles } from "../features/bottles/CabinetBottles";
import { bottleQueries } from "../features/bottles/bottleQueries";
import { TastingEntryCard } from "../features/tastings/TastingEntryCard";
import { cachedFirst } from "../state/cachedFirst";

export const Route = createFileRoute("/cabinets/$cabinetId/")({
  loader: ({ context, params }) => cachedFirst(context.queryClient, bottleQueries.list(params.cabinetId)),
  component: Bottles,
});

function Bottles() {
  const { cabinetId } = Route.useParams();
  return <CabinetBottles cabinetId={cabinetId} tastingEntry={<TastingEntryCard cabinetId={cabinetId} />} />;
}
