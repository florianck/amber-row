import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, Navigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { FavouriteChoice } from "./lib/FavouriteChoice";
import { FavouriteQuestion } from "./lib/FavouriteQuestion";
import { useCompletion } from "./lib/useCompletion";
import { useGuideSteps } from "./lib/useGuideSteps";
import { tastingQueries } from "./tastingQueries";

export function FavouritePage({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  const {
    data: { drams, completedAt },
  } = useSuspenseQuery(tastingQueries.detail(tastingId));
  const completion = useCompletion(tastingId);
  const steps = useGuideSteps(drams.length + 1);
  if (completedAt !== null && !completion.pending) {
    return (
      <Navigate
        to="/tastings/$tastingId"
        params={{ tastingId }}
        state={completion.failed ? { justCompleted: true } : {}}
        replace
      />
    );
  }
  return (
    <Screen
      endsWithBar
      start={
        <IconLink
          render={
            <Link
              to="/tastings/$tastingId/guide"
              params={{ tastingId }}
              search={{ dram: drams.length }}
              {...steps.previous}
              aria-label={t("guide.previous")}
            />
          }
        >
          ‹
        </IconLink>
      }
    >
      <FavouriteQuestion />
      <FavouriteChoice drams={drams} completion={completion} />
    </Screen>
  );
}
