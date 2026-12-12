import { expect, test } from "vitest";
import { type CropDrawing, cropDrawing, tooSmallToPrint } from "../cropGeometry";

function drawn({ transform: [a, b, c, d, e, f] }: CropDrawing, x: number, y: number) {
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

test("an uncropped, unturned photo is drawn as it is", () => {
  const drawing = cropDrawing(
    { width: 1500, height: 2000 },
    { area: { x: 0, y: 0, width: 1500, height: 2000 }, rotation: 0 },
  );

  expect([drawing.width, drawing.height]).toEqual([1500, 2000]);
  expect(drawn(drawing, 0, 0)).toEqual({ x: 0, y: 0 });
  expect(drawn(drawing, 1500, 2000)).toEqual({ x: 1500, y: 2000 });
});

test("a crop moves the chosen area to the top left corner of the output", () => {
  const drawing = cropDrawing(
    { width: 2000, height: 1500 },
    { area: { x: 400, y: 100, width: 900, height: 1200 }, rotation: 0 },
  );

  expect([drawing.width, drawing.height]).toEqual([900, 1200]);
  expect(drawn(drawing, 400, 100)).toEqual({ x: 0, y: 0 });
  expect(drawn(drawing, 1300, 1300)).toEqual({ x: 900, y: 1200 });
});

test("a quarter turn clockwise stands a landscape photo upright, its top left corner at the top right", () => {
  const drawing = cropDrawing(
    { width: 2000, height: 1500 },
    { area: { x: 0, y: 0, width: 1500, height: 2000 }, rotation: 90 },
  );

  expect([drawing.width, drawing.height]).toEqual([1500, 2000]);
  const topLeft = drawn(drawing, 0, 0);
  expect(topLeft.x).toBeCloseTo(1500);
  expect(topLeft.y).toBeCloseTo(0);
  const bottomLeft = drawn(drawing, 0, 1500);
  expect(bottomLeft.x).toBeCloseTo(0);
  expect(bottomLeft.y).toBeCloseTo(0);
  const bottomRight = drawn(drawing, 2000, 1500);
  expect(bottomRight.x).toBeCloseTo(0);
  expect(bottomRight.y).toBeCloseTo(2000);
});

test("a straightened photo turns around the centre of the area it spans", () => {
  const drawing = cropDrawing(
    { width: 1000, height: 1000 },
    { area: { x: 0, y: 0, width: 1414, height: 1414 }, rotation: 45 },
  );

  const centre = drawn(drawing, 500, 500);
  expect(centre.x).toBeCloseTo(707.1, 0);
  expect(centre.y).toBeCloseTo(707.1, 0);
  const topLeft = drawn(drawing, 0, 0);
  expect(topLeft.x).toBeCloseTo(707.1, 0);
  expect(topLeft.y).toBeCloseTo(0, 0);
});

test("a crop larger than 2,000 px is scaled down to 2,000 px on its long side", () => {
  const drawing = cropDrawing(
    { width: 4000, height: 3000 },
    { area: { x: 1000, y: 0, width: 2250, height: 3000 }, rotation: 0 },
  );

  expect([drawing.width, drawing.height]).toEqual([1500, 2000]);
  expect(drawn(drawing, 1000, 0)).toEqual({ x: 0, y: 0 });
  expect(drawn(drawing, 3250, 3000)).toEqual({ x: 1500, y: 2000 });
});

test("a crop under 900 px tall in the photo is too small to print sharply on the Menu Page", () => {
  expect(tooSmallToPrint({ x: 0, y: 0, width: 674, height: 899 })).toBe(true);
  expect(tooSmallToPrint({ x: 0, y: 0, width: 675, height: 900 })).toBe(false);
});
