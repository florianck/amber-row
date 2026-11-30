import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FormProblem, revalidateLogic, useAppForm } from "../../components/form";
import { Kicker } from "../../components/ornament";
import { authMutations } from "./authMutations";
import { AuthForm, AuthScreen, DisplayHeading, SwitchLink } from "./lib/AuthScreen";
import { PasswordResetFields, passwordResetDefaults } from "./lib/CredentialFields";
import { RecoveryCodeNotice } from "./lib/RecoveryCodeNotice";
import { problemMessage } from "./lib/messages";

export function PasswordResetPage() {
  const { t } = useTranslation("auth");
  const reset = useMutation(authMutations.resetPassword());
  const form = useAppForm({
    defaultValues: passwordResetDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      reset.mutate({ ...value, username: value.username.trim(), recoveryCode: value.recoveryCode.trim() });
    },
  });
  return (
    <AuthScreen title={t("passwordReset.title")}>
      {reset.isSuccess ? (
        <RecoveryCodeNotice recoveryCode={reset.data.recoveryCode} occasion="passwordReset" />
      ) : (
        <>
          <Kicker>{t("passwordReset.kicker")}</Kicker>
          <DisplayHeading>{t("passwordReset.heading")}</DisplayHeading>
          <p className="text-[15px]/relaxed text-muted">{t("passwordReset.explanation")}</p>
          <AuthForm onSubmit={() => form.handleSubmit()}>
            <PasswordResetFields form={form} />
            {reset.isError ? <FormProblem>{t(problemMessage(reset.error))}</FormProblem> : null}
            <form.AppForm>
              <form.SubmitButton pending={reset.isPending}>
                {reset.isPending ? t("passwordReset.submitting") : t("passwordReset.submit")}
              </form.SubmitButton>
            </form.AppForm>
          </AuthForm>
          <SwitchLink question={t("passwordReset.remembered")} to="/sign-in">
            {t("passwordReset.signIn")}
          </SwitchLink>
        </>
      )}
    </AuthScreen>
  );
}
