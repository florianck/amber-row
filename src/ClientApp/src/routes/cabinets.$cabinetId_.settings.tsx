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
    const bottles = await cachedFirst(context.queryClient, bottleQueries.list(params.cabinetId));
    return { bottleCount: bottles.length };
  },
  notFoundComponent: CabinetNotFound,
  component: CabinetSettings,
});

function CabinetSettings() {
  const { cabinetId } = Route.useParams();
  const { bottleCount } = Route.useLoaderData();
  return (
    <CabinetSettingsPage
      cabinetId={cabinetId}
      bottleCount={bottleCount}
      invitations={<CabinetInvitations cabinetId={cabinetId} />}
    />
  );
}
