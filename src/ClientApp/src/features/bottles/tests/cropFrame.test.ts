import { expect, test } from "vitest";
import { type CropFrame, cropFrame, rotationOf } from "../cropFrame";

const upright: CropFrame = { status: "loading", position: { x: 0, y: 0 }, zoom: 1, quarterTurns: 0, straightening: 0 };

test.each([
  [12, 0, 12],
  [-30, 0, -30],
  [80, 1, -10],
  [-100, 3, -10],
  [400, 0, 40],
])(
  "a two-finger twist to %i° counts as %i quarter turns straightened by %i°",
  (rotation, quarterTurns, straightening) => {
    const twisted = cropFrame(upright, { type: "twisted", rotation });

    expect([twisted.quarterTurns, twisted.straightening]).toEqual([quarterTurns, straightening]);
  },
);

test("a twist after a 90° turn keeps the turn and straightens it", () => {
  const turned = cropFrame(upright, { type: "turned" });

  const twisted = cropFrame(turned, { type: "twisted", rotation: 95 });

  expect(rotationOf(twisted)).toBe(95);
  expect([twisted.quarterTurns, twisted.straightening]).toEqual([1, 5]);
});
