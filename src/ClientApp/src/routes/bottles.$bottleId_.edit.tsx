import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import {
  fillWithAutofill,
  forgetAutofill,
  useAutofillReading,
  useAutofillSuggestion,
} from "../features/autofill/autofill";
import { EmptyFieldsAutofill } from "../features/autofill/EmptyFieldsAutofill";
import { BottleNotFound } from "../features/bottles/BottleNotFound";
import { bottleQueries } from "../features/bottles/bottleQueries";
import { EditBottlePage, forgetEditBottlePage } from "../features/bottles/EditBottlePage";
import { openCurrentBottle } from "../features/bottles/openBottle";
import { loadCabinets } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/bottles/$bottleId_/edit")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: {
    handler: ({ context, params }) =>
      Promise.all([openCurrentBottle(context.queryClient, params.bottleId), loadCabinets(context.queryClient)]),
    // By default the router shows a preloaded screen at once and runs its loader behind it.
    staleReloadMode: "blocking",
  },
  onLeave: () => {
    forgetAutofill();
    forgetEditBottlePage();
  },
  notFoundComponent: BottleNotFound,
  component: EditBottle,
});

function EditBottle() {
  const { bottleId } = Route.useParams();
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  const suggested = useAutofillSuggestion();
  const reading = useAutofillReading();
  return (
    <EditBottlePage
      bottleId={bottleId}
      autofill={{
        control: <EmptyFieldsAutofill photos={bottle.photos.map((photo) => photo.key)} />,
        reading,
        suggested,
        suggestionsFor: fillWithAutofill,
      }}
    />
  );
}
