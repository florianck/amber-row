import { describe, expect, test } from "vitest";
import { type AutofillFlow, autofillFlow, nothingToRead } from "../autofillFlow";
import { aSuggestion } from "../autofillHandlers";

const photo = "0123456789abcdef0123456789abcdef";
const newerPhoto = "fedcba9876543210fedcba9876543210";

const reading: AutofillFlow = { status: "reading", photo };

const states: Record<string, AutofillFlow> = {
  idle: nothingToRead,
  uploading: { status: "uploading" },
  reading,
  suggested: { status: "suggested", photo, fields: aSuggestion().fields },
  notRecognised: { status: "notRecognised", photo },
  failed: { status: "failed", photo },
  allowanceUsedUp: { status: "allowanceUsedUp", photo },
  budgetUsedUp: { status: "budgetUsedUp", photo },
};

describe("a photo", () => {
  test.each(Object.entries(states))("being uploaded moves %s to uploading", (_, state) => {
    expect(autofillFlow(state, { type: "photoUploading" })).toEqual({ status: "uploading" });
  });

  test.each(Object.entries(states))("removed or refused moves %s back to nothing to read", (_, state) => {
    expect(autofillFlow(state, { type: "photoGone" })).toEqual(nothingToRead);
  });

  test.each(Object.entries(states))("stored and being read moves %s to reading it", (_, state) => {
    expect(autofillFlow(state, { type: "reading", photo: newerPhoto })).toEqual({
      status: "reading",
      photo: newerPhoto,
    });
  });
});

describe("the answer for the photo being read", () => {
  test("with a recognised spirit is a suggestion", () => {
    const suggestion = aSuggestion();

    expect(autofillFlow(reading, { type: "answered", photo, suggestion })).toEqual({
      status: "suggested",
      photo,
      fields: suggestion.fields,
    });
  });

  test("without a recognised spirit says so", () => {
    expect(
      autofillFlow(reading, {
        type: "answered",
        photo,
        suggestion: aSuggestion({ recognised: false }),
      }),
    ).toEqual({ status: "notRecognised", photo });
  });

  test("that failed can be tried again", () => {
    expect(autofillFlow(reading, { type: "failed", photo })).toEqual({
      status: "failed",
      photo,
    });
  });

  test("refused for the used-up Allowance says so", () => {
    expect(autofillFlow(reading, { type: "allowanceUsedUp", photo })).toEqual({
      status: "allowanceUsedUp",
      photo,
    });
  });

  test("refused for the used-up Budget says so", () => {
    expect(autofillFlow(reading, { type: "budgetUsedUp", photo })).toEqual({
      status: "budgetUsedUp",
      photo,
    });
  });
});

describe("an answer that comes too late", () => {
  const lateAnswers = [
    { type: "answered", photo, suggestion: aSuggestion() },
    { type: "failed", photo },
    { type: "allowanceUsedUp", photo },
    { type: "budgetUsedUp", photo },
  ] as const;

  test.each(lateAnswers)("for an older photo is ignored: $type", (answer) => {
    const readingNewer: AutofillFlow = { status: "reading", photo: newerPhoto };

    expect(autofillFlow(readingNewer, answer)).toBe(readingNewer);
  });

  test.each(lateAnswers)("after the photo was removed is ignored: $type", (answer) => {
    expect(autofillFlow(nothingToRead, answer)).toBe(nothingToRead);
  });
});
