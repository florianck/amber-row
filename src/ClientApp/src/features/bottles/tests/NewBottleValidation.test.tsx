import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { chooseSpiritCategory, renderPage, save } from "./newBottlePage";

test("a missing name or numbers that cannot be are explained at their field and not sent", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle(), received));
  const { person } = renderPage();
  await chooseSpiritCategory(person, "Rum");
  const age = screen.getByRole("textbox", { name: "Alter (Jahre)" });
  const alcohol = screen.getByRole("textbox", { name: "Alkohol (% vol.)" });
  const volume = screen.getByRole("textbox", { name: "Inhalt (ml)" });
  await person.type(age, "zwölf");
  await person.type(alcohol, "40,55");
  await person.type(volume, "0");

  await person.click(save());

  expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription("Gib der Flasche einen Namen.");
  expect(age).toHaveAccessibleDescription("Ganze Jahre von 1 bis 100.");
  expect(alcohol).toHaveAccessibleDescription("Von 0 bis 100, höchstens eine Nachkommastelle.");
  expect(volume).toHaveAccessibleDescription("Ganze Milliliter von 1 bis 10.000.");
  expect(received).toEqual([]);
});

test("a name over 100 characters is explained", async () => {
  const { person } = renderPage();
  const name = await screen.findByRole("textbox", { name: "Name" });
  await chooseSpiritCategory(person, "Rum");
  await person.type(name, "x".repeat(101));

  await person.click(save());

  expect(name).toHaveAccessibleDescription("Der Name hat höchstens 100 Zeichen.");
});
