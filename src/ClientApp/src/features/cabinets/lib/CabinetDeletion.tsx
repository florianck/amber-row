import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Member } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { FormProblem, useAppForm } from "../../../components/form";
import { cabinetMutations } from "../cabinetMutations";
import { namesOf } from "./CabinetMembers";
import { problemMessage } from "./messages";

const typedAsIs = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

interface CabinetDeletionProps {
  cabinetId: string;
  name: string;
  bottleCount: number;
  others: Member[];
}

export function CabinetDeletion({ cabinetId, name, bottleCount, others }: CabinetDeletionProps) {
  const { t } = useTranslation("cabinets");
  const contents =
    others.length === 0
      ? t("settings.deletion.contents", { name, count: bottleCount })
      : t("settings.deletion.sharedContents", { name, count: bottleCount, others: namesOf(others) });
  return (
    <section aria-labelledby="deletion-heading" className="mt-10 rounded-card border border-danger/40 p-4">
      <h2 id="deletion-heading" className="font-display text-lg font-bold text-danger">
        {t("settings.deletion.heading")}
      </h2>
      <p className="mt-1.5 text-[13.5px]/normal text-muted">
        {contents} {t("settings.deletion.explanation")}
      </p>
      <ConfirmedDeletion cabinetId={cabinetId} name={name} />
    </section>
  );
}

function ConfirmedDeletion({ cabinetId, name }: Pick<CabinetDeletionProps, "cabinetId" | "name">) {
  const { t } = useTranslation("cabinets");
  const navigate = useNavigate();
  const deletion = useMutation(cabinetMutations.delete(useQueryClient()));
  const connection = useConnection();
  const form = useAppForm({
    defaultValues: { name: "" },
    onSubmit: () => {
      // The page unmounts once the list no longer holds the Cabinet, and Query then drops mutate's own callbacks.
      void deletion.mutateAsync(cabinetId).then(
        () => navigate({ to: "/" }),
        () => null,
      );
    },
  });
  const leaving = deletion.isPending || deletion.isSuccess;
  return (
    <form
      noValidate
      className="mt-4 flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField name="name">
        {(field) => <field.TextField label={t("settings.deletion.confirmation")} autoComplete="off" {...typedAsIs} />}
      </form.AppField>
      {deletion.isError ? <FormProblem>{t(problemMessage(deletion.error))}</FormProblem> : null}
      <form.Subscribe selector={(state) => state.values.name === name}>
        {(confirmed) => (
          <Button
            type="submit"
            variant="danger"
            className="w-full"
            disabled={!confirmed || leaving || connection.offline}
            focusableWhenDisabled
            aria-describedby={connection.describedBy}
          >
            {leaving ? t("settings.deletion.submitting") : t("settings.deletion.submit")}
          </Button>
        )}
      </form.Subscribe>
      {connection.hint}
    </form>
  );
}
