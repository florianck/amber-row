import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BottleDescription } from "../features/bottles/BottleDescription";
import { BackToMenu } from "../features/menus/BackToMenu";
import { MenuNotFound } from "../features/menus/MenuNotFound";
import { menuQueries } from "../features/menus/menuQueries";
import { openMenuBottle } from "../features/menus/openMenu";
import { OwnerPreviewBar } from "../features/menus/OwnerPreviewBar";
import { ownerPreview } from "../features/menus/ownerPreview";

export const Route = createFileRoute("/menu/$cabinetId_/$bottleId")({
  validateSearch: ownerPreview,
  loader: ({ context, params }) => openMenuBottle(context.queryClient, params.cabinetId, params.bottleId),
  notFoundComponent: MenuNotFound,
  component: GuestBottle,
});

function GuestBottle() {
  const { cabinetId, bottleId } = Route.useParams();
  const { preview } = Route.useSearch();
  const { data: bottle } = useSuspenseQuery(menuQueries.bottle(cabinetId, bottleId));
  return bottle === null ? (
    <MenuNotFound />
  ) : (
    <article className="pb-10">
      {preview === true ? <OwnerPreviewBar cabinetId={cabinetId} /> : null}
      <BottleDescription bottle={bottle} back={<BackToMenu cabinetId={cabinetId} preview={preview === true} />} />
    </article>
  );
}
