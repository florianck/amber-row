import { HttpResponse, http } from "msw";
import type { AutofillAllowance, AutofillSuggestion, SuggestedFields } from "../../apiClient/generated/data-contracts";

export function anAllowance(overrides: Partial<AutofillAllowance> = {}): AutofillAllowance {
  return { remaining: 27, total: 30, month: "2026-11", lookups: { remaining: 10, total: 10 }, ...overrides };
}

const nothingSuggested: SuggestedFields = {
  name: null,
  producer: null,
  spiritCategory: null,
  style: null,
  country: null,
  region: null,
  ageInYears: null,
  alcoholByVolume: null,
  volumeInMillilitres: null,
  description: null,
  nose: null,
  palate: null,
  finish: null,
};

export function suggestedFields(overrides: Partial<SuggestedFields> = {}): SuggestedFields {
  return { ...nothingSuggested, ...overrides };
}

export function aSuggestion(overrides: Partial<AutofillSuggestion> = {}): AutofillSuggestion {
  return {
    recognised: true,
    fields: suggestedFields({
      name: { value: "Metaxa 12 Stars", source: "label", quote: null },
      producer: { value: "Metaxa", source: "label", quote: null },
      style: { value: "Amber Spirit", source: "model-knowledge", quote: null },
      country: { value: "GR", source: "model-knowledge", quote: null },
      ageInYears: { value: 12, source: "label", quote: null },
      alcoholByVolume: { value: 40.5, source: "label", quote: null },
    }),
    allowance: anAllowance({ remaining: 26 }),
    receipt: null,
    ...overrides,
  };
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { status, title: "Problem", code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export const autofillHandlers = {
  allowance: (allowance: AutofillAllowance = anAllowance()) =>
    http.get("*/api/autofill/allowance", () => HttpResponse.json(allowance)),
  suggests: (suggestion: AutofillSuggestion = aSuggestion(), received: unknown[] = []) =>
    http.post("*/api/autofill", async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(suggestion);
    }),
  refuses: (code: string, status: number) => http.post("*/api/autofill", () => problem(status, code)),
};
