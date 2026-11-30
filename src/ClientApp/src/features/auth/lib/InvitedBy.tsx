import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { authQueries } from "../authQueries";

export function InvitedBy() {
  const { t } = useTranslation("auth");
  const { data: received } = useSuspenseQuery(authQueries.receivedInvitations());
  return received.map((invitation) => (
    <p key={invitation.id} className="mt-1 text-[13.5px] text-muted">
      {t("account.invitedBy", { sender: invitation.sender ?? t("account.invitations.deletedAccount") })}
    </p>
  ));
}
