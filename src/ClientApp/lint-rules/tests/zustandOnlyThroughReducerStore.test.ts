import { ruleTesterFor } from "./ruleTester.ts";
import { zustandOnlyThroughReducerStore } from "../zustandOnlyThroughReducerStore.ts";

const ruleTester = ruleTesterFor("ts");

ruleTester.run("zustand-only-through-reducer-store", zustandOnlyThroughReducerStore, {
  valid: [
    { code: 'import { create } from "zustand";', filename: "/repo/src/ClientApp/src/state/createReducerStore.ts" },
    {
      code: 'import { createReducerStore } from "../../state/createReducerStore";',
      filename: "/repo/src/ClientApp/src/features/autofill/autofillStore.ts",
    },
  ],
  invalid: [
    {
      code: 'import { create } from "zustand";',
      filename: "/repo/src/ClientApp/src/features/autofill/autofillStore.ts",
      errors: [{ message: /createReducerStore.*discriminated union.*pure reducer/su }],
    },
    {
      code: 'import { createStore } from "zustand/vanilla";',
      filename: "/repo/src/ClientApp/src/features/autofill/autofillStore.ts",
      errors: 1,
    },
    {
      code: 'import { create } from "zustand";',
      filename: "/repo/src/ClientApp/src/state/anotherStore.ts",
      errors: 1,
    },
    {
      code: 'export { create } from "zustand";',
      filename: "/repo/src/ClientApp/src/state/zustand.ts",
      errors: 1,
    },
    {
      code: 'const zustand = await import("zustand");',
      filename: "/repo/src/ClientApp/src/features/autofill/autofillStore.ts",
      errors: 1,
    },
  ],
});
