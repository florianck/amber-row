import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Glass, GlassRow, WaitingGlasses } from "../GlassRow";

function glassesOf(container: HTMLElement) {
  return [...container.querySelectorAll("svg")];
}

test("there is one Glass per Dram, hidden from screen readers and without any text", () => {
  const { container } = render(<GlassRow tones={[1, 3, 5]} />);

  const glasses = glassesOf(container);
  expect(glasses).toHaveLength(3);
  for (const glass of glasses) {
    expect(glass).toHaveAttribute("aria-hidden", "true");
    expect(glass).toHaveAttribute("data-state", "full");
  }
  expect(container).toHaveTextContent("");
});

test("each Glass takes the light of its Dram", () => {
  const { container } = render(<GlassRow tones={[2, 4]} />);

  const [first, second] = glassesOf(container);
  expect(first).toHaveClass("[--tone:var(--color-dram-2)]");
  expect(second).toHaveClass("[--tone:var(--color-dram-4)]");
});

test.each(["empty", "full", "lastDrop"] as const)("a Glass can be %s", (state) => {
  const { container } = render(<Glass tone={1} height={40} state={state} />);

  expect(glassesOf(container)[0]).toHaveAttribute("data-state", state);
});

test.each([
  [2, [1, 5]],
  [3, [1, 3, 5]],
  [6, [1, 2, 3, 3, 4, 5]],
])("while waiting for %i Drams as many Glasses fill one after another", (count, tones) => {
  const { container } = render(<WaitingGlasses count={count} />);

  const glasses = glassesOf(container);
  expect(glasses.map((glass) => glass.dataset.state)).toEqual(tones.map(() => "filling"));
  expect(glasses.map((glass) => glass.getAttribute("class")?.match(/color-dram-(\d)/u)?.[1])).toEqual(
    tones.map(String),
  );
  expect(glasses.map((glass) => glass.querySelector("[style]")?.getAttribute("style"))).toEqual(
    tones.map((_tone, index) => `animation-delay: ${(index * 12) / 10}s;`),
  );
});
