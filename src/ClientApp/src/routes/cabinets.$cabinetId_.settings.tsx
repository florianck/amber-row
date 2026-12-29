import { onlineManager, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CabinetInvitations } from "../features/auth/CabinetInvitations";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { bottleQueries } from "../features/bottles/bottleQueries";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { CabinetSettingsPage } from "../features/cabinets/CabinetSettingsPage";
import { openCabinet } from "../features/cabinets/openCabinet";
import { cachedFirst } from "../state/cachedFirst";

export const Route = createFileRoute("/cabinets/$cabinetId_/settings")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context, params }) => {
    await openCabinet(context.queryClient, params.cabinetId);
    await cachedFirst(context.queryClient, bottleQueries.list(params.cabinetId));
  },
  notFoundComponent: CabinetNotFound,
  component: CabinetSettings,
});

function CabinetSettings() {
  const { cabinetId } = Route.useParams();
  const { data: bottles } = useSuspenseQuery({
    ...bottleQueries.list(cabinetId),
    // Query aborts the loader's refresh when the screen before this one unmounts, and the count must be right.
    refetchOnMount: onlineManager.isOnline() && "always",
    refetchOnWindowFocus: false,
  });
  return (
    <CabinetSettingsPage
      cabinetId={cabinetId}
      bottleCount={bottles.length}
      invitations={<CabinetInvitations cabinetId={cabinetId} />}
    />
  );
}
