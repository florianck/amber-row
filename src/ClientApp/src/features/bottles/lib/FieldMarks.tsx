import { createContext, type ReactNode, use } from "react";
import { useTranslation } from "react-i18next";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { markOf, type SuggestibleField } from "./suggestion";

const Suggestion = createContext<SuggestedFields | null>(null);

export function FieldMarks({ suggested, children }: { suggested: SuggestedFields | null; children: ReactNode }) {
  return <Suggestion value={suggested}>{children}</Suggestion>;
}

export function useFieldMarks() {
  const { t } = useTranslation("bottles");
  const suggested = use(Suggestion);
  return (field: SuggestibleField, isDirty: boolean) => {
    const kind = markOf(suggested, field, isDirty);
    return kind === null ? undefined : { kind, label: t(`suggestion.${kind}`) };
  };
}
