import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { FormProblem } from "../../../components/form";
import { authMutations } from "../authMutations";
import { problemMessage } from "./messages";

export function SignInFirst({ invitation }: { invitation: string }) {
  const { t } = useTranslation("auth");
  return (
    <div className="mt-6 grid gap-2.5">
      <Link to="/sign-in" search={{ invitation }} className={cn(buttonVariants(), "w-full")}>
        {t("join.signIn")}
      </Link>
      <Link to="/sign-up" search={{ invitation }} className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
        {t("join.signUp")}
      </Link>
    </div>
  );
}

export function Joining({ invitation }: { invitation: string }) {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const accept = useMutation(authMutations.acceptInvitation(useQueryClient()));
  const leaving = accept.isPending || accept.isSuccess;
  return (
    <div className="mt-6 flex flex-col gap-4">
      {accept.isError ? <FormProblem>{t(problemMessage(accept.error))}</FormProblem> : null}
      <Button
        className="w-full"
        disabled={leaving}
        focusableWhenDisabled
        onClick={() => {
          accept.mutate(invitation, {
            onSuccess: ({ cabinetId }) => {
              void navigate({ to: "/cabinets/$cabinetId", params: { cabinetId } });
            },
          });
        }}
      >
        {leaving ? t("join.joining") : t("join.submit")}
      </Button>
    </div>
  );
}
