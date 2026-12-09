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
import { EditBottlePage } from "../features/bottles/EditBottlePage";
import { openBottle } from "../features/bottles/openBottle";
import { loadCabinets } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/bottles/$bottleId_/edit")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: ({ context, params }) =>
    Promise.all([openBottle(context.queryClient, params.bottleId), loadCabinets(context.queryClient)]),
  onLeave: forgetAutofill,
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
        control: <EmptyFieldsAutofill photo={bottle.photos.find((photo) => photo.main)?.key ?? null} />,
        reading,
        suggested,
        suggestionsFor: fillWithAutofill,
      }}
    />
  );
}
