import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FormProblem, revalidateLogic, useAppForm } from "../../components/form";
import { authMutations } from "./authMutations";
import { AuthForm, AuthScreen, DisplayHeading, SwitchLink } from "./lib/AuthScreen";
import { SignInFields, signInDefaults } from "./lib/CredentialFields";
import { problemMessage } from "./lib/messages";

export function SignInPage({ invitation }: { invitation?: string | undefined }) {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const signIn = useMutation(authMutations.signIn(useQueryClient()));
  const form = useAppForm({
    defaultValues: signInDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      signIn.mutate(
        { username: value.username.trim(), password: value.password },
        {
          onSuccess: () => {
            void (invitation === undefined ? navigate({ to: "/" }) : navigate({ to: "/join", search: { invitation } }));
          },
        },
      );
    },
  });
  const leaving = signIn.isPending || signIn.isSuccess;
  return (
    <AuthScreen title={t("signIn.title")}>
      <DisplayHeading>{t("signIn.heading")}</DisplayHeading>
      <AuthForm onSubmit={() => form.handleSubmit()}>
        <SignInFields form={form} />
        {signIn.isError ? <FormProblem>{t(problemMessage(signIn.error))}</FormProblem> : null}
        <form.AppForm>
          <form.SubmitButton pending={leaving}>
            {leaving ? t("signIn.submitting") : t("signIn.submit")}
          </form.SubmitButton>
        </form.AppForm>
      </AuthForm>
      <SwitchLink question={t("signIn.forgotPassword")} to="/password-reset">
        {t("signIn.resetPassword")}
      </SwitchLink>
      <SwitchLink question={t("signIn.noAccount")} to="/sign-up" invitation={invitation}>
        {t("signIn.signUp")}
      </SwitchLink>
    </AuthScreen>
  );
}
