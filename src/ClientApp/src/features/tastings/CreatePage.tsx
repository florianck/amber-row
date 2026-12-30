import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { Screen } from "../../components/screen";
import { CreateContent } from "./lib/CreateContent";
import { Waiting } from "./lib/Waiting";
import { useFollowSuggestion } from "./lib/useFollowSuggestion";
import { useSuggestion } from "./suggestion";

export function CreatePage({ cabinetId }: { cabinetId: string }) {
  const follow = useFollowSuggestion();
  return (
    <div className="contents" ref={follow}>
      <Stage cabinetId={cabinetId} />
    </div>
  );
}

function Stage({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  const flow = useSuggestion();
  const back = (
    <IconLink render={<Link to="/cabinets/$cabinetId/tastings" params={{ cabinetId }} aria-label={t("list.back")} />}>
      ‹
    </IconLink>
  );
  return flow.status === "asking" ? (
    <Screen start={back}>
      <Waiting flow={flow} />
    </Screen>
  ) : (
    <Screen title={t("create.heading")} start={back}>
      <CreateContent cabinetId={cabinetId} interrupted={flow.status === "interrupted" ? flow.request : undefined} />
    </Screen>
  );
}
