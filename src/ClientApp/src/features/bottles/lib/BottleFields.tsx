import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { ageProblem, alcoholProblem, bottleFormDefaults, limits, nameProblem, volumeProblem } from "./bottleForm";
import { allCountries, frequentCountries } from "../../../i18n/countries";
import { SpiritCategoryField } from "./SpiritCategoryField";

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

export const Identity = withForm({
  defaultValues: bottleFormDefaults,
  render: function IdentityRender({ form }) {
    const { t } = useTranslation("bottles");
    const problem = useProblem();
    return (
      <>
        <form.AppField name="name" validators={{ onDynamic: ({ value }) => problem(nameProblem(value)) }}>
          {(field) => <field.TextField label={t("form.name")} required autoComplete="off" autoCapitalize="words" />}
        </form.AppField>
        <form.AppField name="producer">
          {(field) => (
            <field.TextField
              label={t("form.producer")}
              autoComplete="off"
              autoCapitalize="words"
              maxLength={limits.producer}
            />
          )}
        </form.AppField>
        <div className="grid grid-cols-2 gap-2.5">
          <form.AppField name="spiritCategory">
            {(field) => (
              <SpiritCategoryField
                value={field.state.value}
                onChoose={(category) => {
                  field.handleChange(category);
                }}
              />
            )}
          </form.AppField>
          <form.AppField name="style">
            {(field) => (
              <field.TextField
                label={t("form.style")}
                placeholder={t("form.stylePlaceholder")}
                autoComplete="off"
                maxLength={limits.style}
              />
            )}
          </form.AppField>
        </div>
      </>
    );
  },
});

export const Origin = withForm({
  defaultValues: bottleFormDefaults,
  render: function OriginRender({ form }) {
    const { t } = useTranslation("bottles");
    return (
      <div className="grid grid-cols-2 gap-2.5">
        <form.AppField name="country">
          {(field) => (
            <field.SelectField label={t("form.country")}>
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
        <form.AppField name="region">
          {(field) => (
            <field.TextField
              label={t("form.region")}
              placeholder={t("form.regionPlaceholder")}
              autoComplete="off"
              maxLength={limits.region}
            />
          )}
        </form.AppField>
      </div>
    );
  },
});

export const Numbers = withForm({
  defaultValues: bottleFormDefaults,
  render: function NumbersRender({ form }) {
    const { t } = useTranslation("bottles");
    const problem = useProblem();
    return (
      <div className="grid grid-cols-3 gap-2.5">
        <form.AppField name="ageInYears" validators={{ onDynamic: ({ value }) => problem(ageProblem(value)) }}>
          {(field) => <field.TextField label={t("form.age")} inputMode="numeric" autoComplete="off" />}
        </form.AppField>
        <form.AppField name="alcoholByVolume" validators={{ onDynamic: ({ value }) => problem(alcoholProblem(value)) }}>
          {(field) => <field.TextField label={t("form.alcohol")} inputMode="decimal" autoComplete="off" />}
        </form.AppField>
        <form.AppField
          name="volumeInMillilitres"
          validators={{ onDynamic: ({ value }) => problem(volumeProblem(value)) }}
        >
          {(field) => <field.TextField label={t("form.volume")} inputMode="numeric" autoComplete="off" />}
        </form.AppField>
      </div>
    );
  },
});

export const Texts = withForm({
  defaultValues: bottleFormDefaults,
  render: function TextsRender({ form }) {
    const { t } = useTranslation("bottles");
    return (
      <>
        <Section title={t("form.descriptionSection")}>
          <form.AppField name="description">
            {(field) => <field.TextAreaField label={t("form.description")} rows={4} maxLength={limits.description} />}
          </form.AppField>
        </Section>
        <Section title={t("form.tasting")}>
          {(["nose", "palate", "finish"] as const).map((note) => (
            <form.AppField key={note} name={note}>
              {(field) => <field.TextAreaField label={t(`form.${note}`)} rows={2} maxLength={limits.tastingNote} />}
            </form.AppField>
          ))}
        </Section>
        <Section title={t("form.privateSection")}>
          <form.AppField name="privateNote">
            {(field) => (
              <field.TextAreaField
                label={t("form.privateNote")}
                hint={t("form.privateNoteHint")}
                placeholder={t("form.privateNotePlaceholder")}
                rows={3}
                maxLength={limits.privateNote}
              />
            )}
          </form.AppField>
        </Section>
      </>
    );
  },
});
