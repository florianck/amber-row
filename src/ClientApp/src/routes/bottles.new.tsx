import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { AutofillPanel } from "../features/autofill/AutofillPanel";
import {
  fillWithAutofill,
  followNewBottlePhoto,
  forgetAutofill,
  useAutofillSuggestion,
} from "../features/autofill/autofill";
import { NewBottlePage } from "../features/bottles/NewBottlePage";
import { forgetNewBottlePhoto, watchNewBottlePhoto } from "../features/bottles/newBottlePhoto";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { cabinetQueries } from "../features/cabinets/cabinetQueries";
import { openCabinet } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/bottles/new")({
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
  onEnter: ({ context }) => {
    followNewBottlePhoto({ watch: watchNewBottlePhoto, queryClient: context.queryClient });
  },
  onLeave: () => {
    forgetAutofill();
    forgetNewBottlePhoto();
  },
  notFoundComponent: CabinetNotFound,
  component: NewBottle,
});

function NewBottle() {
  const { cabinet = "" } = Route.useSearch();
  const { data: opened } = useSuspenseQuery(cabinetQueries.detail(cabinet));
  const suggested = useAutofillSuggestion();
  return (
    <NewBottlePage
      cabinetId={opened.id}
      cabinetName={opened.name}
      autofill={{ panel: <AutofillPanel />, suggested, suggestionsFor: fillWithAutofill }}
    />
  );
}
