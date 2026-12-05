import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { FieldRow } from "../../../components/field";
import { withForm } from "../../../components/form";
import { ageProblem, alcoholProblem, bottleFormDefaults, nameProblem, textLimits, volumeProblem } from "./bottleForm";
import { allCountries, frequentCountries } from "../../../i18n/countries";
import { FieldMarks, useFieldMarks } from "./FieldMarks";
import { SpiritCategoryField } from "./SpiritCategoryField";
import { useFieldProblems } from "./useFieldProblems";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="pt-4 pb-2 font-sc text-xs font-semibold uppercase tracking-[0.24em] text-amber">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function useProblem() {
  const { t } = useTranslation("bottles");
  return (problem: Parameters<typeof t>[0] | undefined) => (problem === undefined ? undefined : t(problem));
}

const Kind = withForm({
  defaultValues: bottleFormDefaults,
  render: function KindRender({ form }) {
    const { t } = useTranslation("bottles");
    const { tooLong } = useFieldProblems();
    const markOf = useFieldMarks();
    return (
      <FieldRow columns={2}>
        <form.AppField name="spiritCategory">
          {(field) => (
            <SpiritCategoryField
              value={field.state.value}
              mark={markOf("spiritCategory", field.state.meta.isDirty)}
              onChoose={(category) => {
                field.handleChange(category);
              }}
            />
          )}
        </form.AppField>
        <form.AppField name="style" validators={{ onDynamic: ({ value }) => tooLong("style", value) }}>
          {(field) => (
            <field.TextField
              label={t("form.style")}
              mark={markOf("style", field.state.meta.isDirty)}
              placeholder={t("form.stylePlaceholder")}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              limit={textLimits.style}
            />
          )}
        </form.AppField>
      </FieldRow>
    );
  },
});

export const Identity = withForm({
  defaultValues: bottleFormDefaults,
  render: function IdentityRender({ form }) {
    const { t } = useTranslation("bottles");
    const { tooLong } = useFieldProblems();
    const problem = useProblem();
    const markOf = useFieldMarks();
    return (
      <>
        <form.AppField name="name" validators={{ onDynamic: ({ value }) => problem(nameProblem(value)) }}>
          {(field) => (
            <field.TextField
              label={t("form.name")}
              mark={markOf("name", field.state.meta.isDirty)}
              required
              autoComplete="off"
              autoCapitalize="words"
              autoCorrect="off"
              enterKeyHint="next"
            />
          )}
        </form.AppField>
        <form.AppField name="producer" validators={{ onDynamic: ({ value }) => tooLong("producer", value) }}>
          {(field) => (
            <field.TextField
              label={t("form.producer")}
              mark={markOf("producer", field.state.meta.isDirty)}
              autoComplete="off"
              autoCapitalize="words"
              autoCorrect="off"
              enterKeyHint="next"
              limit={textLimits.producer}
            />
          )}
        </form.AppField>
        <Kind form={form} />
      </>
    );
  },
});

export const Origin = withForm({
  defaultValues: bottleFormDefaults,
  render: function OriginRender({ form }) {
    const { t } = useTranslation("bottles");
    const { tooLong } = useFieldProblems();
    const markOf = useFieldMarks();
    return (
      <FieldRow columns={2}>
        <form.AppField name="country">
          {(field) => (
            <field.SelectField label={t("form.country")} mark={markOf("country", field.state.meta.isDirty)}>
              <option value="">{t("form.noCountry")}</option>
              <optgroup label={t("form.frequentCountries")}>
                {frequentCountries.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("form.allCountries")}>
                {allCountries.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </optgroup>
            </field.SelectField>
          )}
        </form.AppField>
        <form.AppField name="region" validators={{ onDynamic: ({ value }) => tooLong("region", value) }}>
          {(field) => (
            <field.TextField
              label={t("form.region")}
              mark={markOf("region", field.state.meta.isDirty)}
              placeholder={t("form.regionPlaceholder")}
              autoComplete="off"
              autoCapitalize="words"
              autoCorrect="off"
              enterKeyHint="next"
              limit={textLimits.region}
            />
          )}
        </form.AppField>
      </FieldRow>
    );
  },
});

export const Numbers = withForm({
  defaultValues: bottleFormDefaults,
  render: function NumbersRender({ form }) {
    const { t } = useTranslation("bottles");
    const problem = useProblem();
    const markOf = useFieldMarks();
    return (
      <FieldRow columns={3}>
        <form.AppField name="ageInYears" validators={{ onDynamic: ({ value }) => problem(ageProblem(value)) }}>
          {(field) => (
            <field.TextField
              label={t("form.age")}
              mark={markOf("ageInYears", field.state.meta.isDirty)}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="next"
            />
          )}
        </form.AppField>
        <form.AppField name="alcoholByVolume" validators={{ onDynamic: ({ value }) => problem(alcoholProblem(value)) }}>
          {(field) => (
            <field.TextField
              label={t("form.alcohol")}
              mark={markOf("alcoholByVolume", field.state.meta.isDirty)}
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="next"
            />
          )}
        </form.AppField>
        <form.AppField
          name="volumeInMillilitres"
          validators={{ onDynamic: ({ value }) => problem(volumeProblem(value)) }}
        >
          {(field) => (
            <field.TextField
              label={t("form.volume")}
              mark={markOf("volumeInMillilitres", field.state.meta.isDirty)}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="next"
            />
          )}
        </form.AppField>
      </FieldRow>
    );
  },
});

export const Texts = withForm({
  defaultValues: bottleFormDefaults,
  render: function TextsRender({ form }) {
    const { t } = useTranslation("bottles");
    const { tooLong } = useFieldProblems();
    const markOf = useFieldMarks();
    return (
      <>
        <Section title={t("form.descriptionSection")}>
          <form.AppField name="description" validators={{ onDynamic: ({ value }) => tooLong("description", value) }}>
            {(field) => (
              <field.TextAreaField
                label={t("form.description")}
                mark={markOf("description", field.state.meta.isDirty)}
                rows={4}
                limit={textLimits.description}
              />
            )}
          </form.AppField>
        </Section>
        <Section title={t("form.tasting")}>
          {(["nose", "palate", "finish"] as const).map((note) => (
            <form.AppField key={note} name={note} validators={{ onDynamic: ({ value }) => tooLong(note, value) }}>
              {(field) => (
                <field.TextAreaField
                  label={t(`form.${note}`)}
                  mark={markOf(note, field.state.meta.isDirty)}
                  rows={2}
                  limit={textLimits[note]}
                />
              )}
            </form.AppField>
          ))}
        </Section>
        <Section title={t("form.privateSection")}>
          <form.AppField name="privateNote" validators={{ onDynamic: ({ value }) => tooLong("privateNote", value) }}>
            {(field) => (
              <field.TextAreaField
                label={t("form.privateNote")}
                hint={t("form.privateNoteHint")}
                placeholder={t("form.privateNotePlaceholder")}
                rows={3}
                limit={textLimits.privateNote}
              />
            )}
          </form.AppField>
        </Section>
      </>
    );
  },
});

export const Details = withForm({
  defaultValues: bottleFormDefaults,
  props: { suggested: null as SuggestedFields | null },
  render: function DetailsRender({ form, suggested }) {
    const { t } = useTranslation("bottles");
    return (
      <FieldMarks suggested={suggested}>
        <Section title={t("form.details")}>
          <Identity form={form} />
          <Origin form={form} />
          <Numbers form={form} />
        </Section>
        <Texts form={form} />
      </FieldMarks>
    );
  },
});
