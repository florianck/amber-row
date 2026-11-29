import { type ESTree, defineRule } from "@oxlint/plugins";

const insteadOf: Readonly<Record<string, string>> = {
  useState:
    "useState is banned (ADR-0011). Put selection and filters in the URL (router params, validated search params), forms in TanStack Form, server data in queryOptions, and a client flow in a reducer store made by createReducerStore.",
  useReducer:
    "useReducer is banned (ADR-0011). Write the reducer as a pure root file of the feature and make the store with createReducerStore from src/state.",
  useEffect:
    "useEffect is banned (ADR-0011). Load data with queryOptions in a route loader or useSuspenseQuery, react to user input in the event handler, and subscribe to a browser API with useSyncExternalStore.",
  useLayoutEffect:
    "useLayoutEffect is banned like useEffect (ADR-0011). React to user input in the event handler and subscribe to a browser API with useSyncExternalStore.",
  memo: "memo is banned (ADR-0011): the React Compiler memoizes components. Remove the wrapper.",
};

function bannedName(name: string): string | undefined {
  return Object.hasOwn(insteadOf, name) ? insteadOf[name] : undefined;
}

function importedName(specifier: ESTree.ImportSpecifier): string {
  return specifier.imported.type === "Identifier" ? specifier.imported.name : specifier.imported.value;
}

export const noReactStateHooks = defineRule({
  meta: { type: "problem", docs: { description: "Bans React's local state, effect and memo APIs." } },
  create(context) {
    const reactNamespaces = new Set<string>();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react") {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier") {
            const message = bannedName(importedName(specifier));
            if (message !== undefined) {
              context.report({ node: specifier, message });
            }
          } else {
            reactNamespaces.add(specifier.local.name);
          }
        }
      },
      MemberExpression(node) {
        if (node.object.type !== "Identifier" || !reactNamespaces.has(node.object.name)) {
          return;
        }
        const message = node.property.type === "Identifier" ? bannedName(node.property.name) : undefined;
        if (message !== undefined) {
          context.report({ node, message });
        }
      },
    };
  },
});
