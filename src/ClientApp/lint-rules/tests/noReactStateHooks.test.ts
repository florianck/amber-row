import { ruleTesterFor } from "./ruleTester.ts";
import { noReactStateHooks } from "../noReactStateHooks.ts";

const ruleTester = ruleTesterFor("tsx");

ruleTester.run("no-react-state-hooks", noReactStateHooks, {
  valid: [
    'import { useSyncExternalStore, Suspense } from "react";',
    'import { useState } from "./notReact";',
    'import * as React from "react"; React.useId();',
  ],
  invalid: [
    {
      code: 'import { useState } from "react";',
      errors: [{ message: /useState.*URL.*TanStack Form.*reducer store/su }],
    },
    { code: 'import { useReducer } from "react";', errors: [{ message: /useReducer.*createReducerStore/su }] },
    {
      code: 'import { useEffect } from "react";',
      errors: [{ message: /useEffect.*queryOptions.*useSyncExternalStore/su }],
    },
    { code: 'import { memo } from "react";', errors: [{ message: /memo.*React Compiler/su }] },
    { code: 'import { useState as useLocal } from "react";', errors: 1 },
    { code: 'import * as React from "react"; React.useState(0);', errors: [{ message: /useState/u }] },
    { code: 'import React from "react"; React.memo(() => null);', errors: [{ message: /memo/u }] },
    { code: 'import { useEffect, useState } from "react";', errors: 2 },
  ],
});
