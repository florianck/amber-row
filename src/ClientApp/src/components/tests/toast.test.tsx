import { act, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Toasts, toasts } from "../toast";

test("a toast added from anywhere is announced", async () => {
  render(<Toasts />);

  act(() => {
    toasts.add({ title: "Gespeichert und auf der Karte" });
  });

  expect(await screen.findByText("Gespeichert und auf der Karte")).toBeVisible();
});
