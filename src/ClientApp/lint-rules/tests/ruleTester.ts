import { RuleTester } from "oxlint/plugins-dev";

export function ruleTesterFor(lang: "ts" | "tsx"): RuleTester {
  return new RuleTester({ languageOptions: { sourceType: "module", parserOptions: { lang } } });
}
