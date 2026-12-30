import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { LookBack } from "./lib/LookBack";
import { Planned } from "./lib/Planned";
import { TastingDeletion } from "./lib/TastingDeletion";
import { tastingQueries } from "./tastingQueries";

export function TastingPage({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  const { data: tasting } = useSuspenseQuery(tastingQueries.detail(tastingId));
  const { cabinetId, completedAt } = tasting;
  return (
    <Screen
      start={
        <IconLink
          render={<Link to="/cabinets/$cabinetId/tastings" params={{ cabinetId }} aria-label={t("list.back")} />}
        >
          ‹
        </IconLink>
      }
    >
      {completedAt === null ? <Planned tasting={tasting} /> : <LookBack tasting={{ ...tasting, completedAt }} />}
      <TastingDeletion tasting={tasting} />
    </Screen>
  );
}
