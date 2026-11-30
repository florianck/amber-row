import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BottleDescription } from "../features/bottles/BottleDescription";
import { BackToMenu } from "../features/menus/BackToMenu";
import { MenuNotFound } from "../features/menus/MenuNotFound";
import { menuQueries } from "../features/menus/menuQueries";
import { openMenuBottle } from "../features/menus/openMenu";

export const Route = createFileRoute("/menu/$cabinetId_/$bottleId")({
  loader: ({ context, params }) => openMenuBottle(context.queryClient, params.cabinetId, params.bottleId),
  notFoundComponent: MenuNotFound,
  component: GuestBottle,
});

function GuestBottle() {
  const { cabinetId, bottleId } = Route.useParams();
  const { data: bottle } = useSuspenseQuery(menuQueries.bottle(cabinetId, bottleId));
  return bottle === null ? (
    <MenuNotFound />
  ) : (
    <article className="pb-10">
      <BottleDescription bottle={bottle} back={<BackToMenu cabinetId={cabinetId} />} />
    </article>
  );
}
