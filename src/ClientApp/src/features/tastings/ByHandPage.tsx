import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { bottleQueries } from "../bottles/bottleQueries";
import { ByHandForm } from "./lib/ByHandForm";
import { TooFewBottles } from "./lib/TooFewBottles";
import { fewestDrams } from "./lib/WhiskyChoice";
import { suitableBottles } from "./suitableBottles";

export function ByHandPage({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  const { data: bottles } = useSuspenseQuery(bottleQueries.list(cabinetId));
  const { byHand } = suitableBottles(bottles);
  return (
    <Screen
      title={t("byHand.heading")}
      start={
        <IconLink
          render={<Link to="/cabinets/$cabinetId/tastings" params={{ cabinetId }} aria-label={t("list.back")} />}
        >
          ‹
        </IconLink>
      }
    >
      {byHand.length < fewestDrams ? (
        <TooFewBottles cabinetId={cabinetId} count={byHand.length} />
      ) : (
        <ByHandForm cabinetId={cabinetId} whiskies={byHand} />
      )}
    </Screen>
  );
}
