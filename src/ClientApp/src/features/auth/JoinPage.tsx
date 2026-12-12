import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { InvitationLookup } from "../../apiClient/generated/data-contracts";
import { FormProblem } from "../../components/form";
import { Kicker } from "../../components/ornament";
import { authQueries } from "./authQueries";
import { AuthScreen, DisplayHeading } from "./lib/AuthScreen";
import { InvitedInto } from "./lib/InvitedInto";
import { Joining, SignInFirst } from "./lib/JoinActions";
import { problemMessage } from "./lib/messages";

const refusals = {
  accepted: "errors.invitationUsed",
  withdrawn: "errors.invitationWithdrawn",
  expired: "errors.invitationExpired",
} as const;

export function JoinPage({ invitation }: { invitation: string | undefined }) {
  const { t } = useTranslation("auth");
  return (
    <AuthScreen title={t("join.title")}>
      {invitation === undefined ? (
        <FormProblem>{t("errors.invitationUnknown")}</FormProblem>
      ) : (
        <PresentedInvitation invitation={invitation} />
      )}
    </AuthScreen>
  );
}

function PresentedInvitation({ invitation }: { invitation: string }) {
  const { t } = useTranslation("auth");
  const lookup = useQuery(authQueries.invitationLookup(invitation));
  if (lookup.isError) {
    return <FormProblem>{t(problemMessage(lookup.error))}</FormProblem>;
  }
  if (lookup.data === undefined) {
    return null;
  }
  if (lookup.data.status !== "open") {
    return <FormProblem>{t(refusals[lookup.data.status])}</FormProblem>;
  }
  if (lookup.data.cabinetName === null) {
    return <FormProblem>{t("errors.invitationWithoutCabinet")}</FormProblem>;
  }
  return <Invitation invitation={invitation} lookup={lookup.data} />;
}

function Invitation({ invitation, lookup }: { invitation: string; lookup: InvitationLookup }) {
  const { t } = useTranslation("auth");
  const { data: owner } = useQuery(authQueries.me());
  return (
    <>
      <Kicker>{t("signUp.invitedKicker")}</Kicker>
      <DisplayHeading>
        <InvitedInto lookup={lookup} />
      </DisplayHeading>
      <p className="text-[15px]/relaxed text-muted">{t("join.explanation")}</p>
      {owner === null ? <SignInFirst invitation={invitation} /> : null}
      {owner ? <Joining invitation={invitation} /> : null}
    </>
  );
}
