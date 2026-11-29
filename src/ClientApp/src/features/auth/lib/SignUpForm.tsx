import type { UseMutationResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { FirstOwnerRegistration, Registration } from "../../../apiClient/generated/data-contracts";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { Kicker } from "../../../components/ornament";
import { AuthForm, DisplayHeading, FormProblem, SwitchLink } from "./AuthScreen";
import { SignUpFields, signUpDefaults } from "./CredentialFields";
import { problemMessage } from "./messages";

interface SignUpFormProps {
  register: UseMutationResult<Registration, Error, FirstOwnerRegistration>;
}

export function SignUpForm({ register }: SignUpFormProps) {
  const { t } = useTranslation("auth");
  const form = useAppForm({
    defaultValues: signUpDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      register.mutate({ ...value, bootstrapCode: value.bootstrapCode.trim(), username: value.username.trim() });
    },
  });
  return (
    <>
      <Kicker>{t("signUp.kicker")}</Kicker>
      <DisplayHeading>{t("signUp.heading")}</DisplayHeading>
      <AuthForm onSubmit={() => form.handleSubmit()}>
        <SignUpFields form={form} />
        {register.isError ? <FormProblem>{t(problemMessage(register.error))}</FormProblem> : null}
        <form.AppForm>
          <form.SubmitButton pending={register.isPending}>
            {register.isPending ? t("signUp.submitting") : t("signUp.submit")}
          </form.SubmitButton>
        </form.AppForm>
      </AuthForm>
      <SwitchLink question={t("signUp.haveAccount")} to="/sign-in">
        {t("signUp.signIn")}
      </SwitchLink>
    </>
  );
}
