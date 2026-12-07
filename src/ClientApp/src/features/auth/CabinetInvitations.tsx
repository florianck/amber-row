import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/button";
import { useConnection } from "../../components/connection";
import { FormProblem } from "../../components/form";
import { authMutations } from "./authMutations";
import { authQueries } from "./authQueries";
import { InvitationLink } from "./lib/InvitationLink";
import { InvitationRow } from "./lib/InvitationList";
import { problemMessage } from "./lib/messages";

export function CabinetInvitations({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("auth");
  const queryClient = useQueryClient();
  const { data: invitations = [] } = useQuery(authQueries.invitations());
  const create = useMutation(authMutations.createCabinetInvitation(queryClient));
  const withdraw = useMutation(authMutations.withdrawInvitation(queryClient));
  const connection = useConnection();
  const open = invitations.filter((invitation) => invitation.cabinetId === cabinetId && invitation.status === "open");
  return (
    <section aria-labelledby="cabinet-invitations-heading" className="mt-6">
      <h3 id="cabinet-invitations-heading" className="font-display text-lg font-bold">
        {t("cabinetInvitations.heading")}
      </h3>
      <p className="mt-1.5 text-[13.5px]/normal text-muted">{t("cabinetInvitations.explanation")}</p>
      {open.length === 0 ? null : (
        <ul className="mt-3 grid grid-cols-1 gap-2">
          {open.map((invitation) => (
            <InvitationRow
              key={invitation.id}
              invitation={invitation}
              namingItsCabinet={false}
              withdrawing={withdraw.isPending && withdraw.variables === invitation.id}
              connection={connection}
              onWithdraw={() => {
                withdraw.mutate(invitation.id);
              }}
            />
          ))}
        </ul>
      )}
      {withdraw.isError ? <FormProblem>{t(problemMessage(withdraw.error))}</FormProblem> : null}
      {create.isSuccess ? <InvitationLink token={create.data.token} page="/join" /> : null}
      {create.isError ? <FormProblem>{t(problemMessage(create.error))}</FormProblem> : null}
      <Button
        variant="ghost"
        className="mt-4 w-full"
        disabled={create.isPending || connection.offline}
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
        onClick={() => {
          create.mutate(cabinetId);
        }}
      >
        {create.isPending ? t("account.invitations.creating") : t("cabinetInvitations.create")}
      </Button>
      {connection.hint}
    </section>
  );
}
