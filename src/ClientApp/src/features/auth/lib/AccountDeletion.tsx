import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { FormProblem, useAppForm } from "../../../components/form";
import { authMutations } from "../authMutations";
import { AuthForm, typedAsIs } from "./AuthScreen";
import { problemMessage } from "./messages";

export function AccountDeletion({ username }: { username: string }) {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const deletion = useMutation(authMutations.deleteAccount(useQueryClient()));
  const connection = useConnection();
  const form = useAppForm({
    defaultValues: { username: "" },
    onSubmit: ({ value }) => {
      deletion.mutate(value.username, {
        onSuccess: () => {
          void navigate({ to: "/" });
        },
      });
    },
  });
  const leaving = deletion.isPending || deletion.isSuccess;
  return (
    <section aria-labelledby="deletion-heading" className="mt-10 rounded-card border border-danger/40 p-4">
      <h2 id="deletion-heading" className="font-display text-lg font-bold text-danger">
        {t("account.deletion.heading")}
      </h2>
      <p className="mt-1.5 text-[13.5px]/normal text-muted">{t("account.deletion.explanation")}</p>
      <AuthForm onSubmit={() => form.handleSubmit()}>
        <form.AppField name="username">
          {(field) => <field.TextField label={t("account.deletion.confirmation")} autoComplete="off" {...typedAsIs} />}
        </form.AppField>
        {deletion.isError ? <FormProblem>{t(problemMessage(deletion.error))}</FormProblem> : null}
        <form.Subscribe selector={(state) => state.values.username === username}>
          {(confirmed) => (
            <Button
              type="submit"
              variant="danger"
              className="w-full"
              disabled={!confirmed || leaving || connection.offline}
              focusableWhenDisabled
              aria-describedby={connection.describedBy}
            >
              {leaving ? t("account.deletion.submitting") : t("account.deletion.submit")}
            </Button>
          )}
        </form.Subscribe>
        {connection.hint}
      </AuthForm>
    </section>
  );
}
