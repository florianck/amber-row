---
status: accepted, a Tasting's texts exempted by ADR-0030, Proofs for the Source Language's texts added by ADR-0031
---

# Bottle texts are stored per language from v1

v1 is German only, but a Menu in several languages is expected later, so a Bottle's translatable texts (description and Tasting Notes) are stored per language from the start. Each Bottle has a Source Language, in v1 always `de`, that it always has a complete set of texts in and that every lookup falls back to. Everything else is not translated. Proper names (name, producer, Style, region) stay as written. Structured values are rendered by the UI: the Spirit Category is an enum with i18n keys, the country is an ISO 3166-1 alpha-2 code, and numbers are formatted per locale.

## Considered options

- **A `bottle_texts` table, keyed by `(bottle_id, language)` and mapped as an owned collection** was chosen. A translation is made one language at a time, and "is this Bottle complete in English?" stays a trivial query.
- **A jsonb map per field** (`{"de": "…"}`) was rejected. It scatters one translation over four columns and makes completeness checks awkward.
- **German columns now, translations later** was rejected. It would mean a data migration and a breaking API change once the feature arrives.

## Consequences

- Language tags are BCP 47, in v1 `de` rather than `de-DE`, so that `de-AT` resolves through `de`. Content language and UI language are separate concepts.
- The Owner API already exposes `texts: [{ language, description, nose, palate, finish }]`. The v1 UI edits only the Source Language entry.
- The Menu and the Printed Menu resolve texts through one Domain method with fallback to the Source Language. Taking the language as a parameter comes with the multilingual Menu feature.
- Autofill writes into the Source Language.
