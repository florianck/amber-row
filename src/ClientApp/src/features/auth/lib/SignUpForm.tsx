import { type UseMutationResult, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { OwnerRegistration, Registration } from "../../../apiClient/generated/data-contracts";
import { FormProblem, revalidateLogic, useAppForm } from "../../../components/form";
import { Kicker } from "../../../components/ornament";
import { authQueries } from "../authQueries";
import { AuthForm, DisplayHeading, SwitchLink } from "./AuthScreen";
import { InvitedInto } from "./InvitedInto";
import { BootstrapCodeField, NewCredentialFields, signUpDefaults } from "./CredentialFields";
import { problemMessage } from "./messages";

interface SignUpFormProps {
  register: UseMutationResult<Registration, Error, OwnerRegistration>;
  invitation: string | undefined;
}

export function SignUpForm({ register, invitation }: SignUpFormProps) {
  const { t } = useTranslation("auth");
  const form = useAppForm({
    defaultValues: signUpDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      const credentials = { username: value.username.trim(), password: value.password };
      register.mutate(
        invitation === undefined
          ? { ...credentials, bootstrapCode: value.bootstrapCode.trim() }
          : { ...credentials, invitationToken: invitation },
      );
    },
  });
  return (
    <>
      <Kicker>{invitation === undefined ? t("signUp.kicker") : t("signUp.invitedKicker")}</Kicker>
      <DisplayHeading>{t("signUp.heading")}</DisplayHeading>
      {invitation === undefined ? null : <CabinetInvitedInto invitation={invitation} />}
      <AuthForm onSubmit={() => form.handleSubmit()}>
        {invitation === undefined ? <BootstrapCodeField form={form} /> : null}
        <NewCredentialFields form={form} />
        {register.isError ? <FormProblem>{t(problemMessage(register.error))}</FormProblem> : null}
        <form.AppForm>
          <form.SubmitButton pending={register.isPending}>
            {register.isPending ? t("signUp.submitting") : t("signUp.submit")}
          </form.SubmitButton>
        </form.AppForm>
      </AuthForm>
      <SwitchLink question={t("signUp.haveAccount")} to="/sign-in" invitation={invitation}>
        {t("signUp.signIn")}
      </SwitchLink>
    </>
  );
}

function CabinetInvitedInto({ invitation }: { invitation: string }) {
  const { data: lookup } = useQuery(authQueries.invitationLookup(invitation));
  return lookup === undefined || lookup.cabinetName === null ? null : (
    <p className="text-[15px]/relaxed text-muted">
      <InvitedInto lookup={lookup} />
    </p>
  );
}
