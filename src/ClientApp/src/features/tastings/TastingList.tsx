import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { CreateTasting } from "./lib/CreateTasting";
import { NoTastings } from "./lib/NoTastings";
import { TastingSection } from "./lib/TastingSection";
import { tastingQueries } from "./tastingQueries";

export function TastingList({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  const { data: tastings } = useSuspenseQuery(tastingQueries.list(cabinetId));
  const planned = tastings.filter((tasting) => tasting.completedAt === null);
  const past = tastings
    .filter((tasting) => tasting.completedAt !== null)
    .toSorted((one, other) => Date.parse(String(other.completedAt)) - Date.parse(String(one.completedAt)));
  return (
    <Screen
      title={t("list.heading")}
      start={
        <IconLink render={<Link to="/cabinets/$cabinetId" params={{ cabinetId }} aria-label={t("list.toCabinet")} />}>
          ‹
        </IconLink>
      }
    >
      {tastings.length === 0 ? <NoTastings /> : null}
      <TastingSection id="planned-tastings" heading={t("list.planned")} tastings={planned} />
      <TastingSection id="past-tastings" heading={t("list.past")} tastings={past} />
      <CreateTasting cabinetId={cabinetId} />
    </Screen>
  );
}
