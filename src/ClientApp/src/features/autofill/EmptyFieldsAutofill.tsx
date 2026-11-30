import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { AutofillAllowance } from "../../apiClient/generated/data-contracts";
import { Button } from "../../components/button";
import { useConnection } from "../../components/connection";
import { readStoredPhoto, useAutofill } from "./autofill";
import { AutofillPanel } from "./AutofillPanel";
import { autofillQueries } from "./autofillQueries";
import { monthsOf } from "./lib/months";

function useHint(photo: string | null, allowance: AutofillAllowance | undefined) {
  const { t } = useTranslation("autofill");
  if (photo === null) {
    return t("emptyFields.noPhoto");
  }
  if (allowance === undefined) {
    return null;
  }
  return allowance.remaining === 0
    ? t("emptyFields.allowanceUsedUp", monthsOf(allowance.month))
    : t("emptyFields.remaining", {
        remaining: allowance.remaining,
        total: allowance.total,
        month: monthsOf(allowance.month).month,
      });
}

export function EmptyFieldsAutofill({ photo }: { photo: string | null }) {
  const { t } = useTranslation("autofill");
  const hintId = useId();
  const queryClient = useQueryClient();
  const flow = useAutofill();
  const { data: allowance } = useQuery(autofillQueries.allowance());
  const hint = useHint(photo, allowance);
  const connection = useConnection();
  const describedBy = [hint === null ? undefined : hintId, connection.describedBy].filter(Boolean).join(" ");
  const disabled = connection.offline || photo === null || allowance?.remaining === 0 || flow.status === "reading";
  return (
    <section className="mt-2.5 flex flex-col gap-1.5">
      <Button
        variant="ghost"
        size="sm"
        disabled={disabled}
        focusableWhenDisabled
        aria-describedby={describedBy === "" ? undefined : describedBy}
        onClick={() => {
          if (photo !== null) {
            readStoredPhoto(photo, queryClient);
          }
        }}
      >
        <span aria-hidden="true">✦</span>
        {t("emptyFields.fill")}
      </Button>
      {hint === null ? null : (
        <p id={hintId} className="text-center text-xs text-muted">
          {hint}
        </p>
      )}
      {connection.hint}
      <AutofillPanel />
    </section>
  );
}
