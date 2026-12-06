import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FormProblem, revalidateLogic, useAppForm } from "../../components/form";
import { Ornament } from "../../components/ornament";
import { cabinetMutations } from "./cabinetMutations";
import { BackToCabinet, CabinetScreen } from "./lib/BackToCabinet";
import { CabinetNameField, cabinetNameDefaults } from "./lib/CabinetNameField";
import { problemMessage } from "./lib/messages";

interface NewCabinetPageProps {
  occasion: "first" | "another";
  account: ReactNode;
}

export function NewCabinetPage({ occasion, account }: NewCabinetPageProps) {
  const { t } = useTranslation("cabinets");
  const navigate = useNavigate();
  const create = useMutation(cabinetMutations.create(useQueryClient()));
  const form = useAppForm({
    defaultValues: cabinetNameDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      create.mutate(value.name.trim(), {
        onSuccess: (cabinet) => {
          void navigate({ to: "/cabinets/$cabinetId", params: { cabinetId: cabinet.id } });
        },
      });
    },
  });
  const leaving = create.isPending || create.isSuccess;
  return (
    <CabinetScreen back={occasion === "another" ? <BackToCabinet to="/" /> : <span />} end={account}>
      <div className="pt-4 text-center">
        <Ornament />
        <h1 className="mt-4 mb-2 font-display text-[30px]/[1.15] font-bold">{t(`newCabinet.${occasion}.heading`)}</h1>
        <p className="text-[15px]/normal text-muted">{t(`newCabinet.${occasion}.explanation`)}</p>
      </div>
      <form
        noValidate
        className="mt-6.5 flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <CabinetNameField form={form} />
        {create.isError ? <FormProblem>{t(problemMessage(create.error))}</FormProblem> : null}
        <form.AppForm>
          <form.SubmitButton pending={leaving}>
            {leaving ? t("newCabinet.submitting") : t(`newCabinet.${occasion}.submit`)}
          </form.SubmitButton>
        </form.AppForm>
      </form>
    </CabinetScreen>
  );
}
