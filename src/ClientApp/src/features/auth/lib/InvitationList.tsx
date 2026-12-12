import { FormProblem } from "../../../components/form";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Invitation } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { type Connection, useConnection } from "../../../components/connection";
import { authMutations } from "../authMutations";
import { authQueries } from "../authQueries";
import { InvitationLink } from "./InvitationLink";
import { problemMessage } from "./messages";

const berlinDate = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" });

interface InvitationRowProps {
  invitation: Invitation;
  namingItsCabinet: boolean;
  withdrawing: boolean;
  onWithdraw: () => void;
  connection: Connection;
}

function InvitationDescription({ invitation, cabinet }: { invitation: Invitation; cabinet: string | null }) {
  const { t } = useTranslation("auth");
  return invitation.status === "open" ? (
    <span className="min-w-0 flex-1">
      <b className="block text-[15.5px] font-semibold">
        {cabinet === null ? t("account.invitations.open") : t("account.invitations.openInto", { name: cabinet })}
      </b>
      <span className="text-[12.5px] text-muted">
        {t("account.invitations.validUntil", { date: berlinDate.format(new Date(invitation.expiresAt)) })}
      </span>
    </span>
  ) : (
    <span className="min-w-0 flex-1">
      <b className="block text-[15.5px] font-semibold">
        {invitation.accepter ?? t("account.invitations.deletedAccount")}
      </b>
      <span className="text-[12.5px] text-muted">
        {cabinet === null
          ? t("account.invitations.acceptedBy")
          : t("account.invitations.acceptedInto", { name: cabinet })}
      </span>
    </span>
  );
}

export function InvitationRow({
  invitation,
  namingItsCabinet,
  withdrawing,
  onWithdraw,
  connection,
}: InvitationRowProps) {
  const { t } = useTranslation("auth");
  const open = invitation.status === "open";
  const cabinet = namingItsCabinet ? invitation.cabinetName : null;
  return (
    <li className="flex items-center gap-3.5 rounded-field bg-raised p-3.5">
      <span
        aria-hidden="true"
        className="flex size-10.5 shrink-0 items-center justify-center rounded-xl bg-bg text-lg text-amber-hi"
      >
        {open ? "✉" : "✓"}
      </span>
      <InvitationDescription invitation={invitation} cabinet={cabinet} />
      {open ? (
        <Button
          variant="danger"
          size="sm"
          disabled={withdrawing || connection.offline}
          focusableWhenDisabled
          aria-describedby={connection.describedBy}
          onClick={onWithdraw}
        >
          {withdrawing ? t("account.invitations.withdrawing") : t("account.invitations.withdraw")}
        </Button>
      ) : null}
    </li>
  );
}

export function InvitationList() {
  const { t } = useTranslation("auth");
  const queryClient = useQueryClient();
  const { data: invitations } = useSuspenseQuery(authQueries.invitations());
  const create = useMutation(authMutations.createInvitation(queryClient));
  const withdraw = useMutation(authMutations.withdrawInvitation(queryClient));
  const connection = useConnection();
  return (
    <section aria-labelledby="invitations-heading" className="mt-6">
      <h2 id="invitations-heading" className="font-sc text-xs font-semibold tracking-[0.24em] text-amber uppercase">
        {t("account.invitations.heading")}
      </h2>
      <p className="mt-2 text-[13.5px]/normal text-muted">{t("account.invitations.explanation")}</p>
      {invitations.length === 0 ? (
        <p className="mt-4 text-[15px] text-muted">{t("account.invitations.empty")}</p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-2">
          {invitations.map((invitation) => (
            <InvitationRow
              key={invitation.id}
              invitation={invitation}
              namingItsCabinet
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
      {create.isSuccess ? <InvitationLink token={create.data.token} /> : null}
      {create.isError ? <FormProblem>{t(problemMessage(create.error))}</FormProblem> : null}
      <Button
        className="mt-5 w-full"
        disabled={create.isPending || connection.offline}
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
        onClick={() => {
          create.mutate();
        }}
      >
        {create.isPending ? t("account.invitations.creating") : t("account.invitations.create")}
      </Button>
      {connection.hint}
    </section>
  );
}
