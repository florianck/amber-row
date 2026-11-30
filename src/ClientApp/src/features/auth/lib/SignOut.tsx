import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { authMutations } from "../authMutations";

export function SignOut() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const signOut = useMutation(authMutations.signOut(useQueryClient()));
  const connection = useConnection();
  return (
    <>
      <Button
        variant="ghost"
        className="mt-10 w-full"
        disabled={signOut.isPending || connection.offline}
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
        onClick={() => {
          signOut.mutate(undefined, {
            onSuccess: () => {
              void navigate({ to: "/" });
            },
          });
        }}
      >
        {signOut.isPending ? t("account.signingOut") : t("account.signOut")}
      </Button>
      {connection.hint}
    </>
  );
}
