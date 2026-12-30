import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { LineUpEditor } from "./lib/LineUpEditor";
import { dropDraftOnLeaving } from "./lineUpEditing";
import { tastingQueries } from "./tastingQueries";

export function LineUpPage({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  const { data: tasting } = useSuspenseQuery(tastingQueries.detail(tastingId));
  return (
    <div className="contents" ref={dropDraftOnLeaving}>
      <Screen
        title={t("lineUp.heading")}
        start={
          <IconLink
            render={<Link to="/tastings/$tastingId" params={{ tastingId }} aria-label={t("guide.backToTasting")} />}
          >
            ‹
          </IconLink>
        }
      >
        <LineUpEditor tasting={tasting} />
      </Screen>
    </div>
  );
}
