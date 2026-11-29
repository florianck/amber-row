import { definePlugin } from "@oxlint/plugins";
import { noReactStateHooks } from "./noReactStateHooks.ts";
import { routeExportsOnlyRoute } from "./routeExportsOnlyRoute.ts";
import { zustandOnlyThroughReducerStore } from "./zustandOnlyThroughReducerStore.ts";

export default definePlugin({
  meta: { name: "amber-row" },
  rules: {
    "no-react-state-hooks": noReactStateHooks,
    "route-exports-only-route": routeExportsOnlyRoute,
    "zustand-only-through-reducer-store": zustandOnlyThroughReducerStore,
  },
});
