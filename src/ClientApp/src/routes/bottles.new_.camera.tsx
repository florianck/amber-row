import { createFileRoute, redirect } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { forgetBackCamera } from "../features/bottles/backCamera";
import { forgetCameraShots } from "../features/bottles/cameraShots";
import { PhotoCamera } from "../features/bottles/PhotoCamera";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { openCabinet } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/bottles/new_/camera")({
  validateSearch: (search: Record<string, unknown>): { cabinet?: string } =>
    typeof search["cabinet"] === "string" && search["cabinet"] !== "" ? { cabinet: search["cabinet"] } : {},
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loaderDeps: ({ search }) => ({ cabinet: search.cabinet }),
  loader: async ({ context, deps }) => {
    if (deps.cabinet === undefined) {
      redirect({ to: "/", throw: true });
    } else {
      await openCabinet(context.queryClient, deps.cabinet);
    }
  },
  onLeave: () => {
    forgetBackCamera();
    forgetCameraShots();
  },
  notFoundComponent: CabinetNotFound,
  component: TakeAPhoto,
});

function TakeAPhoto() {
  const { cabinet = "" } = Route.useSearch();
  return <PhotoCamera cabinetId={cabinet} />;
}
