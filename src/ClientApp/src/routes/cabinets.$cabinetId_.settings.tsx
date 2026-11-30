import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { CabinetSettingsPage } from "../features/cabinets/CabinetSettingsPage";
import { openCabinet } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/cabinets/$cabinetId_/settings")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openCabinet(context.queryClient, params.cabinetId),
  notFoundComponent: CabinetNotFound,
  component: CabinetSettings,
});

function CabinetSettings() {
  const { cabinetId } = Route.useParams();
  return <CabinetSettingsPage cabinetId={cabinetId} />;
}
