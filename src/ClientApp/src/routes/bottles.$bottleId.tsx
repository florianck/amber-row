import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { Connection } from "../components/connection";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { BottleNotFound } from "../features/bottles/BottleNotFound";
import { BottlePage } from "../features/bottles/BottlePage";
import { bottleQueries } from "../features/bottles/bottleQueries";
import { openBottle } from "../features/bottles/openBottle";
import { MenuPageButton, MenuPageHint } from "../features/menus/MenuPagePrinting";

export const Route = createFileRoute("/bottles/$bottleId")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) => openBottle(context.queryClient, params.bottleId),
  notFoundComponent: BottleNotFound,
  component: Bottle,
});

function PrintMenuPage({ connection }: { connection: Connection }) {
  const { bottleId } = Route.useParams();
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  return <MenuPageButton bottle={bottle} connection={connection} />;
}

function Bottle() {
  const { bottleId } = Route.useParams();
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  return (
    <BottlePage bottleId={bottleId} menuPage={{ Button: PrintMenuPage, hint: <MenuPageHint bottle={bottle} /> }} />
  );
}
