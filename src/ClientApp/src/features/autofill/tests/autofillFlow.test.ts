import { describe, expect, test } from "vitest";
import { type AutofillFlow, autofillFlow, nothingToRead } from "../autofillFlow";
import { aSuggestion } from "../autofillHandlers";

const front = "0123456789abcdef0123456789abcdef";
const back = "00112233445566778899aabbccddeeff";
const photos = [front, back];
const newerPhotos = ["fedcba9876543210fedcba9876543210"];

const reading: AutofillFlow = { status: "reading", photos };

const states: Record<string, AutofillFlow> = {
  idle: nothingToRead,
  uploading: { status: "uploading" },
  reading,
  suggested: { status: "suggested", photos, fields: aSuggestion().fields },
  notRecognised: { status: "notRecognised", photos },
  failed: { status: "failed", photos },
  allowanceUsedUp: { status: "allowanceUsedUp", photos },
  budgetUsedUp: { status: "budgetUsedUp", photos },
};

describe("the photos", () => {
  test.each(Object.entries(states))("being uploaded moves %s to uploading", (_, state) => {
    expect(autofillFlow(state, { type: "photoUploading" })).toEqual({ status: "uploading" });
  });

  test.each(Object.entries(states))("removed or refused moves %s back to nothing to read", (_, state) => {
    expect(autofillFlow(state, { type: "photoGone" })).toEqual(nothingToRead);
  });

  test.each(Object.entries(states))("stored and being read moves %s to reading it", (_, state) => {
    expect(autofillFlow(state, { type: "reading", photos: newerPhotos })).toEqual({
      status: "reading",
      photos: newerPhotos,
    });
  });
});

describe("the answer for the photos being read", () => {
  test("with a recognised spirit is a suggestion", () => {
    const suggestion = aSuggestion();

    expect(autofillFlow(reading, { type: "answered", photos, suggestion })).toEqual({
      status: "suggested",
      photos,
      fields: suggestion.fields,
    });
  });

  test("without a recognised spirit says so", () => {
    expect(
      autofillFlow(reading, {
        type: "answered",
        photos,
        suggestion: aSuggestion({ recognised: false }),
      }),
    ).toEqual({ status: "notRecognised", photos });
  });

  test("that failed can be tried again", () => {
    expect(autofillFlow(reading, { type: "failed", photos })).toEqual({
      status: "failed",
      photos,
    });
  });

  test("refused for the used-up Allowance says so", () => {
    expect(autofillFlow(reading, { type: "allowanceUsedUp", photos })).toEqual({
      status: "allowanceUsedUp",
      photos,
    });
  });

  test("refused for the used-up Budget says so", () => {
    expect(autofillFlow(reading, { type: "budgetUsedUp", photos })).toEqual({
      status: "budgetUsedUp",
      photos,
    });
  });
});

describe("an answer that comes too late", () => {
  const lateAnswers = [
    { type: "answered", photos, suggestion: aSuggestion() },
    { type: "failed", photos },
    { type: "allowanceUsedUp", photos },
    { type: "budgetUsedUp", photos },
  ] as const;

  test.each(lateAnswers)("for older photos is ignored: $type", (answer) => {
    const readingNewer: AutofillFlow = { status: "reading", photos: newerPhotos };

    expect(autofillFlow(readingNewer, answer)).toBe(readingNewer);
  });

  test.each(lateAnswers)("for only some of the photos being read is ignored: $type", (answer) => {
    expect(autofillFlow(reading, { ...answer, photos: [front] })).toBe(reading);
  });

  test.each(lateAnswers)("after the photos were removed is ignored: $type", (answer) => {
    expect(autofillFlow(nothingToRead, answer)).toBe(nothingToRead);
  });
});
