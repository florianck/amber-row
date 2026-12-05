import { createContext, type ReactNode, use } from "react";
import { useTranslation } from "react-i18next";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { markOf, type SuggestibleField, suggestible } from "./suggestion";

interface Autofill {
  reading: boolean;
  suggested: SuggestedFields | null;
}

const Suggestion = createContext<Autofill>({ reading: false, suggested: null });

export function FieldMarks({ children, ...autofill }: Autofill & { children: ReactNode }) {
  return <Suggestion value={autofill}>{children}</Suggestion>;
}

export function useFieldMarks() {
  const { t } = useTranslation("bottles");
  const autofill = use(Suggestion);
  return (field: SuggestibleField, { value, meta }: { value: string | null; meta: { isDirty: boolean } }) => {
    const kind = markOf(autofill, field, { value, isDirty: meta.isDirty });
    return kind === null ? undefined : { kind, label: t(`suggestion.${kind}`), order: suggestible.indexOf(field) };
  };
}
