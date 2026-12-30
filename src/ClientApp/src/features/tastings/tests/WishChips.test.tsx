import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { showCreate, wishField } from "./createPage";

const chip = (name: string) => screen.getByRole("button", { name });

test("chips add their text to the typed wish and take exactly that away again", async () => {
  const { person } = await showCreate();
  await person.type(wishField(), "Mein Bruder mag keinen Rauch.");

  await person.click(chip("Nur Schottland"));
  await person.click(chip("Für Einsteiger"));
  expect(wishField()).toHaveValue("Mein Bruder mag keinen Rauch. Nur Schottland, Für Einsteiger");
  expect(chip("Nur Schottland")).toHaveAttribute("aria-pressed", "true");
  expect(chip("Ohne Rauch")).toHaveAttribute("aria-pressed", "false");

  await person.click(chip("Nur Schottland"));
  expect(wishField()).toHaveValue("Mein Bruder mag keinen Rauch. Für Einsteiger");

  await person.click(chip("Für Einsteiger"));
  expect(wishField()).toHaveValue("Mein Bruder mag keinen Rauch.");
});

test("the first chip can be taken out while the second stays", async () => {
  const { person } = await showCreate();

  await person.click(chip("Ohne Rauch"));
  await person.click(chip("Nur Schottland"));
  expect(wishField()).toHaveValue("Ohne Rauch, Nur Schottland");

  await person.click(chip("Ohne Rauch"));
  expect(wishField()).toHaveValue("Nur Schottland");
});

test("typed words around a chip's text are not taken for the chip", async () => {
  const { person } = await showCreate();
  await person.type(wishField(), "Ohne Rauch bitte");

  expect(chip("Ohne Rauch")).toHaveAttribute("aria-pressed", "false");
  await person.click(chip("Ohne Rauch"));

  expect(wishField()).toHaveValue("Ohne Rauch bitte, Ohne Rauch");
});

test("a chip that no longer fits is blocked and says why", async () => {
  const { person } = await showCreate();
  expect(screen.queryByText(/reicht der Platz nicht/u)).not.toBeInTheDocument();
  // 200 characters are allowed: 188 typed, ", " and "Ohne Rauch" fill them.
  await person.click(wishField());
  await person.paste("a".repeat(188));

  expect(chip("Ohne Rauch")).not.toHaveAttribute("aria-disabled", "true");
  expect(chip("Nur Schottland")).toHaveAttribute("aria-disabled", "true");
  expect(chip("Nur Schottland")).toHaveAccessibleDescription(/reicht der Platz nicht/u);
  await person.click(chip("Nur Schottland"));
  expect(wishField()).toHaveValue("a".repeat(188));

  await person.click(chip("Ohne Rauch"));
  expect(wishField()).toHaveValue(`${"a".repeat(188)}, Ohne Rauch`);
  expect(chip("Ohne Rauch")).not.toHaveAttribute("aria-disabled", "true");
});

test.each([
  ["Mit Torf   ", "Mit Torf, Ohne Rauch"],
  ["Ohne Rauch. Danke", "Danke"],
  ["Ohne Rauch , Danke", "Danke"],
  ["Ohne Rauch, Mit Torf. Danke, gern", "Mit Torf. Danke, gern"],
  ["Süß. Ohne Rauch, mild", "Süß. mild"],
  ["Süß, mild, Ohne Rauch", "Süß, mild"],
  ["Süß. Und mild, Ohne Rauch, gern, lecker", "Süß. Und mild, gern, lecker"],
])("tapping Ohne Rauch turns %j into %j", async (typed, expected) => {
  const { person } = await showCreate();
  await person.click(wishField());
  await person.paste(typed);

  await person.click(screen.getByRole("button", { name: "Ohne Rauch" }));

  expect(wishField()).toHaveValue(expected);
});
