import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { authMutations } from "./authMutations";
import { AuthScreen } from "./lib/AuthScreen";
import { RecoveryCodeNotice } from "./lib/RecoveryCodeNotice";
import { SignUpForm } from "./lib/SignUpForm";

export function SignUpPage({ invitation }: { invitation?: string | undefined }) {
  const { t } = useTranslation("auth");
  const register = useMutation(authMutations.register(useQueryClient()));
  return (
    <AuthScreen title={t("signUp.title")}>
      {register.isSuccess ? (
        <RecoveryCodeNotice recoveryCode={register.data.recoveryCode} occasion="signUp" />
      ) : (
        <SignUpForm register={register} invitation={invitation} />
      )}
    </AuthScreen>
  );
}
