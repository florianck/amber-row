import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import type { FieldMark } from "../../../components/field";
import { allCountries } from "../../../i18n/countries";
import { formatNumber } from "../../../i18n/numbers";

type SuggestedValue = string | null;

export type SuggestibleField = keyof SuggestedFields;

export type SuggestionsFor = (fill: (fields: SuggestedFields) => void) => void;

interface FillableForm {
  getFieldMeta: (field: SuggestibleField) => { isDirty: boolean } | undefined;
  setFieldValue: (field: SuggestibleField, value: SuggestedValue, options: { dontUpdateMeta: boolean }) => void;
}

interface SavedForm<Meta extends { isDirty: boolean }> extends FillableForm {
  getFieldValue: (field: SuggestibleField) => SuggestedValue;
  setFieldMeta: (field: SuggestibleField, update: (meta: Meta) => Meta) => void;
}

const suggestible = [
  "name",
  "producer",
  "spiritCategory",
  "style",
  "country",
  "region",
  "ageInYears",
  "alcoholByVolume",
  "volumeInMillilitres",
  "description",
  "nose",
  "palate",
  "finish",
] as const satisfies readonly SuggestibleField[];

const knownCountries = new Set(allCountries.map((country) => country.code));

function usable(fields: SuggestedFields, field: SuggestibleField) {
  const suggested = fields[field];
  return field === "country" && suggested !== null && !knownCountries.has(String(suggested.value)) ? null : suggested;
}

function valueOf(fields: SuggestedFields, field: SuggestibleField): SuggestedValue {
  const suggested = usable(fields, field);
  if (field === "spiritCategory") {
    return fields.spiritCategory?.value ?? null;
  }
  if (suggested === null) {
    return "";
  }
  return typeof suggested.value === "number" ? formatNumber(suggested.value) : suggested.value;
}

export function fillUntouchedFields(form: FillableForm, fields: SuggestedFields): void {
  for (const field of suggestible) {
    if (form.getFieldMeta(field)?.isDirty !== true) {
      form.setFieldValue(field, valueOf(fields, field), { dontUpdateMeta: true });
    }
  }
}

export const revealOrderOf = (field: SuggestibleField) => suggestible.indexOf(field);

export interface FieldState {
  value: string | null;
  isDirty: boolean;
}

const isEmpty = (value: string | null) => (value ?? "").trim() === "";

export function markOf(
  autofill: { reading: boolean; suggested: SuggestedFields | null },
  field: SuggestibleField,
  { value, isDirty }: FieldState,
): FieldMark | null {
  if (autofill.reading) {
    return isEmpty(value) ? "awaiting" : null;
  }
  const fields = autofill.suggested;
  if (fields === null || isDirty) {
    return null;
  }
  const suggested = usable(fields, field);
  if (suggested === null) {
    return "unknown";
  }
  return suggested.source === "label" ? "suggested" : "added";
}

export function fillEmptyFields<Meta extends { isDirty: boolean }>(
  form: SavedForm<Meta>,
  fields: SuggestedFields,
): void {
  for (const field of suggestible) {
    const empty = isEmpty(form.getFieldValue(field));
    form.setFieldMeta(field, (meta) => ({ ...meta, isDirty: !empty }));
  }
  fillUntouchedFields(form, fields);
}
