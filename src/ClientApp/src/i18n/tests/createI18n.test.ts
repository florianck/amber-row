import { expect, test } from "vitest";
import { createI18n } from "../createI18n";

test("texts are German and looked up by namespace", async () => {
  const i18n = await createI18n({ status: { version: "Fassung", schema: "Aufbau" } });

  expect(i18n.language).toBe("de");
  expect(i18n.t("status:version")).toBe("Fassung");
  expect(i18n.t("schema", { ns: "status" })).toBe("Aufbau");
});
