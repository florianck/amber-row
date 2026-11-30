import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../components/form";
import { toasts } from "../../components/toast";
import { bottleMutations } from "./bottleMutations";
import { Identity, Numbers, Origin, Section, Texts } from "./lib/BottleFields";
import { bottleFormDefaults, toNewBottle } from "./lib/bottleForm";
import { NewBottleHeader } from "./lib/NewBottleHeader";
import { SaveBar } from "./lib/SaveBar";

interface NewBottlePageProps {
  cabinetId: string;
  cabinetName: string;
}

export function NewBottlePage({ cabinetId, cabinetName }: NewBottlePageProps) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const add = useMutation(bottleMutations.add(useQueryClient()));
  const form = useAppForm({
    defaultValues: bottleFormDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      add.mutate(
        { cabinetId, bottle: toNewBottle(value) },
        {
          onSuccess: (bottle) => {
            toasts.add({ title: t("form.saved") });
            void navigate({ to: "/bottles/$bottleId", params: { bottleId: bottle.id } });
          },
        },
      );
    },
  });
  return (
    <div className="flex min-h-dvh flex-col">
      <NewBottleHeader cabinetId={cabinetId} cabinetName={cabinetName} />
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex flex-col gap-3 px-5">
          <Section title={t("form.details")}>
            <Identity form={form} />
            <Origin form={form} />
            <Numbers form={form} />
          </Section>
          <Texts form={form} />
          <p className="pt-3 text-[12.5px] text-muted">{t("form.required")}</p>
        </div>
        <SaveBar form={form} pending={add.isPending} failure={add.error} />
      </form>
    </div>
  );
}
