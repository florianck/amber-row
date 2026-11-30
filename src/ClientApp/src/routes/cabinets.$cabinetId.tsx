import { Outlet, createFileRoute } from "@tanstack/react-router";
import { AccountLink } from "../features/auth/AccountLink";
import { onlyWhenSignedIn, ownerToShow } from "../features/auth/authGuards";
import { AddBottleButton } from "../features/bottles/AddBottleButton";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { CabinetShell } from "../features/cabinets/CabinetShell";
import { cabinetQueries } from "../features/cabinets/cabinetQueries";
import { openCabinet } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/cabinets/$cabinetId")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context, params }) => {
    const [owner] = await Promise.all([
      ownerToShow(context.queryClient),
      openCabinet(context.queryClient, params.cabinetId),
      context.queryClient.query(cabinetQueries.list()),
    ]);
    return { owner };
  },
  notFoundComponent: CabinetNotFound,
  component: Cabinet,
});

function Cabinet() {
  const { owner } = Route.useLoaderData();
  const { cabinetId } = Route.useParams();
  return (
    <CabinetShell
      cabinetId={cabinetId}
      account={owner === null ? null : <AccountLink owner={owner} />}
      addBottle={<AddBottleButton cabinetId={cabinetId} />}
    >
      <Outlet />
    </CabinetShell>
  );
}
