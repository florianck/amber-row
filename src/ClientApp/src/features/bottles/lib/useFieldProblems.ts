import { useTranslation } from "react-i18next";
import { formatNumber } from "../../../i18n/numbers";
import { isLimitedText, isTooLong, type LimitedTextField, textLimits } from "./bottleForm";
import { type ProblemField, problemField, problemMessage } from "./messages";

interface ProblemForm<Meta extends { errorMap: object }> {
  setFieldMeta: (field: ProblemField, update: (meta: Meta) => Meta) => void;
}

export function useFieldProblems() {
  const { t } = useTranslation("bottles");
  const tooLongMessage = (field: LimitedTextField) =>
    t("validation.tooLong", { limit: formatNumber(textLimits[field]) });
  return {
    tooLong: (field: LimitedTextField, typed: string) => (isTooLong(field, typed) ? tooLongMessage(field) : undefined),
    showAtField: <Meta extends { errorMap: object }>(form: ProblemForm<Meta>, error: unknown): boolean => {
      const field = problemField(error);
      if (field === undefined) {
        return false;
      }
      const message = isLimitedText(field) ? tooLongMessage(field) : t(problemMessage(error));
      form.setFieldMeta(field, (meta) => ({ ...meta, errorMap: { ...meta.errorMap, onServer: message } }));
      return true;
    },
  };
}
