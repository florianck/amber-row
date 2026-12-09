import { createFileRoute, redirect } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { AutofillPanel } from "../features/autofill/AutofillPanel";
import {
  fillWithAutofill,
  followNewBottlePhotos,
  forgetAutofill,
  useAutofillReading,
  useAutofillSuggestion,
} from "../features/autofill/autofill";
import { NewBottlePage } from "../features/bottles/NewBottlePage";
import { forgetNewBottlePhotos, watchNewBottlePhotos } from "../features/bottles/newBottlePhotos";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { openCabinet } from "../features/cabinets/openCabinet";
import { announceSavedOnMenu } from "../features/menus/MenuPagePrinting";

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
    followNewBottlePhotos({ watch: watchNewBottlePhotos, queryClient: context.queryClient });
  },
  onLeave: () => {
    forgetAutofill();
    forgetNewBottlePhotos();
  },
  notFoundComponent: CabinetNotFound,
  component: NewBottle,
});

function NewBottle() {
  const { cabinet = "" } = Route.useSearch();
  const suggested = useAutofillSuggestion();
  const reading = useAutofillReading();
  const { t } = useTranslation("menus");
  return (
    <NewBottlePage
      cabinetId={cabinet}
      autofill={{ panel: <AutofillPanel />, reading, suggested, suggestionsFor: fillWithAutofill }}
      announceSaved={(bottleId) => {
        announceSavedOnMenu(bottleId, t);
      }}
    />
  );
}
