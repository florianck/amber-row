import { createFileRoute, redirect } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { bottleQueries } from "../features/bottles/bottleQueries";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { openCabinet } from "../features/cabinets/openCabinet";
import { ByHandPage } from "../features/tastings/ByHandPage";
import { cachedFirst } from "../state/cachedFirst";

export const Route = createFileRoute("/tastings/new/by-hand")({
  validateSearch: (search: Record<string, unknown>): { cabinet?: string } =>
    typeof search["cabinet"] === "string" && search["cabinet"] !== "" ? { cabinet: search["cabinet"] } : {},
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loaderDeps: ({ search }) => ({ cabinet: search.cabinet }),
  loader: async ({ context, deps }) => {
    if (deps.cabinet === undefined) {
      redirect({ to: "/", throw: true });
    } else {
      await openCabinet(context.queryClient, deps.cabinet);
      await cachedFirst(context.queryClient, bottleQueries.list(deps.cabinet));
    }
  },
  notFoundComponent: CabinetNotFound,
  component: ByHand,
});

function ByHand() {
  const { cabinet = "" } = Route.useSearch();
  return <ByHandPage cabinetId={cabinet} />;
}
