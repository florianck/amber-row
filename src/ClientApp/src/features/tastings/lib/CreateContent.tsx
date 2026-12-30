import { useSuspenseQuery } from "@tanstack/react-query";
import { bottleQueries } from "../../bottles/bottleQueries";
import { suitableBottles } from "../suitableBottles";
import type { SuggestionRequest } from "../suggestionFlow";
import { CreateForm } from "./CreateForm";
import { Interrupted } from "./Interrupted";
import { TooFewBottles } from "./TooFewBottles";
import { fewestDrams } from "./WhiskyChoice";

interface CreateContentProps {
  cabinetId: string;
  interrupted: SuggestionRequest | undefined;
}

export function CreateContent({ cabinetId, interrupted }: CreateContentProps) {
  const { data: bottles } = useSuspenseQuery(bottleQueries.list(cabinetId));
  const { forSuggestion, byHand } = suitableBottles(bottles);
  if (interrupted !== undefined) {
    return <Interrupted cabinetId={interrupted.cabinetId} />;
  }
  return forSuggestion.length < fewestDrams ? (
    <TooFewBottles cabinetId={cabinetId} count={forSuggestion.length} offMenu={byHand.length - forSuggestion.length} />
  ) : (
    <CreateForm cabinetId={cabinetId} eligible={forSuggestion.length} />
  );
}
