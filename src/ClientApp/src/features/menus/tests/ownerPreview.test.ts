import { expect, test } from "vitest";
import { ownerPreview } from "../ownerPreview";

test("only an explicit preview flag in the address marks an Owner's preview", () => {
  expect(ownerPreview({ preview: true })).toEqual({ preview: true });
  expect(ownerPreview({ preview: "true" })).toEqual({});
  expect(ownerPreview({ preview: 1 })).toEqual({});
  expect(ownerPreview({})).toEqual({});
});
