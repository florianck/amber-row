import { expect, test } from "vitest";
import { invitationSearch } from "../invitationSearch";

test("a link's invitation is kept", () => {
  expect(invitationSearch({ invitation: "the-token", other: "x" })).toEqual({ invitation: "the-token" });
});

test.each([{}, { invitation: "" }, { invitation: 42 }, { invitation: ["the-token"] }])(
  "a missing, empty or malformed invitation (%j) is left out",
  (search) => {
    expect(invitationSearch(search)).toEqual({});
  },
);
