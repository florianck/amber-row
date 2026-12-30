import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { BeforeTheEvening } from "./lib/BeforeTheEvening";
import { ChangeLineUpLink } from "./lib/ChangeLineUpLink";
import { Overview } from "./lib/Overview";
import { TastingDeletion } from "./lib/TastingDeletion";
import { tastingQueries } from "./tastingQueries";

export function TastingPage({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  const { data: tasting } = useSuspenseQuery(tastingQueries.detail(tastingId));
  const { cabinetId } = tasting;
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
      <Overview tasting={tasting} />
      <BeforeTheEvening tasting={tasting} />
      {tasting.completedAt === null ? <ChangeLineUpLink tastingId={tastingId} /> : null}
      <TastingDeletion tasting={tasting} />
    </Screen>
  );
}
