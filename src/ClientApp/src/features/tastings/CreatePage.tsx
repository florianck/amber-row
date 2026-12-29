import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { bottleQueries } from "../bottles/bottleQueries";
import { CreateForm } from "./lib/CreateForm";
import { TooFewBottles } from "./lib/TooFewBottles";
import { fewestDrams } from "./lib/WhiskyChoice";
import { suitableBottles } from "./suitableBottles";

export function CreatePage({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  const { data: bottles } = useSuspenseQuery(bottleQueries.list(cabinetId));
  const { forSuggestion, byHand } = suitableBottles(bottles);
  return (
    <Screen
      title={t("create.heading")}
      start={
        <IconLink
          render={<Link to="/cabinets/$cabinetId/tastings" params={{ cabinetId }} aria-label={t("list.back")} />}
        >
          ‹
        </IconLink>
      }
    >
      {forSuggestion.length < fewestDrams ? (
        <TooFewBottles
          cabinetId={cabinetId}
          count={forSuggestion.length}
          offMenu={byHand.length - forSuggestion.length}
        />
      ) : (
        <CreateForm cabinetId={cabinetId} eligible={forSuggestion.length} />
      )}
    </Screen>
  );
}
