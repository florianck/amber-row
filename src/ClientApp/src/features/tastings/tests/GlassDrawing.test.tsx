import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Glass, type GlassState } from "../GlassRow";

function drawGlass(state: GlassState, height = 48) {
  const { container } = render(<Glass tone={3} state={state} height={height} />);
  const glass = container.querySelector("svg");
  if (glass === null) {
    throw new Error("no Glass");
  }
  return glass;
}

function partsOf(glass: SVGElement) {
  return {
    liquid: glass.querySelector("g g"),
    outline: glass.querySelector(":scope > path[stroke-width]"),
  };
}

test.each([
  ["empty", "[transform:translateY(46px)]"],
  ["full", "[transform:translateY(0px)]"],
  ["lastDrop", "[transform:translateY(15px)]"],
  ["filling", "[transform:translateY(10px)]"],
] as const)("the fill of a Glass shows that it is %s", (state, level) => {
  expect(partsOf(drawGlass(state)).liquid).toHaveClass(level);
});

test("a filling Glass stays half full and still for reduced motion", () => {
  expect(partsOf(drawGlass("filling")).liquid).toHaveClass("motion-safe:animate-glass-fill");
  expect(partsOf(drawGlass("full")).liquid).toHaveClass("motion-reduce:transition-none");
});

test.each([
  ["empty", "stroke-muted/55"],
  ["full", "stroke-amber-hi/80"],
  ["lastDrop", "stroke-amber-hi/80"],
] as const)("the outline of a Glass that is %s", (state, stroke) => {
  expect(partsOf(drawGlass(state)).outline).toHaveClass(stroke);
});

test.each([
  ["empty", false],
  ["full", true],
  ["lastDrop", false],
  ["filling", true],
] as const)("a Glass that is %s glows: %s", (state, glows) => {
  expect(drawGlass(state).getAttribute("class")?.includes("drop-shadow")).toBe(glows);
});

test("a small Glass is drawn with a thicker line", () => {
  expect(partsOf(drawGlass("full", 40)).outline).toHaveAttribute("stroke-width", "2");
  expect(partsOf(drawGlass("full", 41)).outline).toHaveAttribute("stroke-width", "1.3");
});

test("every Glass is filled and clipped by shapes of its own", () => {
  const { container } = render(
    <>
      <Glass tone={1} state="full" height={48} />
      <Glass tone={5} state="full" height={48} />
    </>,
  );

  const ids = [...container.querySelectorAll("svg")].flatMap((glass) => {
    const used = [...glass.querySelectorAll("[clip-path], [fill^='url']")].map((part) =>
      `${part.getAttribute("clip-path")} ${part.getAttribute("fill")}`.match(/url\(#(.+?)\)/u)?.at(1),
    );
    const own = [...glass.querySelectorAll("[id]")].map((shape) => shape.id);
    expect(new Set(used)).toEqual(new Set(own));
    return own;
  });

  expect(new Set(ids).size).toBe(6);
});
