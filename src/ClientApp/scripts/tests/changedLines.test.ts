import { expect, test } from "vitest";
import { matchesMutatePatterns, mutatePatternsFrom, mutateRangesFromDiff } from "../changedLines.ts";

const featureLogic = ["src/features/**/*.{ts,tsx}", "src/state/**/*.ts", "!**/tests/**", "!**/*Handlers.ts"];

const diff = `diff --git a/src/features/bottles/bottlesQueries.ts b/src/features/bottles/bottlesQueries.ts
index 1111111..2222222 100644
--- a/src/features/bottles/bottlesQueries.ts
+++ b/src/features/bottles/bottlesQueries.ts
@@ -3,0 +4,3 @@ import { bottlesApi } from "../../apiClient/apiClient";
+const all = ["bottles"] as const;
+const lists = () => [...all, "list"] as const;
+const details = () => [...all, "detail"] as const;
@@ -20 +23 @@ export const bottlesQueries = {
-  detail: (id: string) => old(id),
+  detail: (id: string) => queryOptions({ queryKey: [...details(), id] }),
@@ -30,2 +32,0 @@ export const bottlesQueries = {
-  removed,
-  lines,
diff --git a/src/features/bottles/BottlePage.tsx b/src/features/bottles/BottlePage.tsx
new file mode 100644
--- /dev/null
+++ b/src/features/bottles/BottlePage.tsx
@@ -0,0 +1,2 @@
+export function BottlePage() {
+  return null;
diff --git a/src/features/bottles/tests/BottlePage.test.tsx b/src/features/bottles/tests/BottlePage.test.tsx
--- a/src/features/bottles/tests/BottlePage.test.tsx
+++ b/src/features/bottles/tests/BottlePage.test.tsx
@@ -1 +1 @@
-old
+new
diff --git a/src/features/bottles/bottlesHandlers.ts b/src/features/bottles/bottlesHandlers.ts
--- a/src/features/bottles/bottlesHandlers.ts
+++ b/src/features/bottles/bottlesHandlers.ts
@@ -1 +1 @@
-old
+new
diff --git a/src/routes/index.tsx b/src/routes/index.tsx
--- a/src/routes/index.tsx
+++ b/src/routes/index.tsx
@@ -1 +1 @@
-old
+new
diff --git a/src/features/bottles/gone.ts b/src/features/bottles/gone.ts
deleted file mode 100644
--- a/src/features/bottles/gone.ts
+++ /dev/null
@@ -1 +0,0 @@
-export const gone = 1;
`;

test("the added and changed lines of feature logic become Stryker mutate ranges", () => {
  expect(mutateRangesFromDiff(diff, featureLogic)).toEqual([
    "src/features/bottles/bottlesQueries.ts:4-6",
    "src/features/bottles/bottlesQueries.ts:23-23",
    "src/features/bottles/BottlePage.tsx:1-2",
  ]);
});

test("a diff that touches no feature logic has nothing to mutate", () => {
  expect(mutateRangesFromDiff("", featureLogic)).toEqual([]);
});

test("a file matches the mutate patterns when an inclusion matches and no exclusion does", () => {
  expect(
    ["src/state/createReducerStore.ts", "src/state/tests/createReducerStore.test.tsx", "src/routes/index.tsx"].map(
      (file) => matchesMutatePatterns(file, featureLogic),
    ),
  ).toEqual([true, false, false]);
});

test("the mutate patterns are read from the Stryker config", () => {
  expect(mutatePatternsFrom(JSON.stringify({ testRunner: "vitest", mutate: featureLogic }))).toEqual(featureLogic);
});

test("a Stryker config without mutate patterns is refused", () => {
  expect(() => mutatePatternsFrom('{"mutate":"src/**"}')).toThrow(/mutate/u);
});
