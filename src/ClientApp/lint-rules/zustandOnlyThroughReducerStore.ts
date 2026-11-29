import { type ESTree, defineRule } from "@oxlint/plugins";

const message =
  "Zustand is used only through createReducerStore from src/state (ADR-0011). Model the flow's state as a discriminated union, write a pure reducer as a root file of the feature, and call createReducerStore(reducer, initial).";

const theReducerStoreFactory = /[/\\]src[/\\]state[/\\]createReducerStore\.ts$/u;

function isZustand(source: ESTree.Expression | null): boolean {
  return (
    source?.type === "Literal" &&
    typeof source.value === "string" &&
    (source.value === "zustand" || source.value.startsWith("zustand/"))
  );
}

export const zustandOnlyThroughReducerStore = defineRule({
  meta: { type: "problem", docs: { description: "Allows Zustand only inside createReducerStore." } },
  create(context) {
    if (theReducerStoreFactory.test(context.filename)) {
      return {};
    }
    const reportZustand = (node: ESTree.Node, source: ESTree.Expression | null): void => {
      if (isZustand(source)) {
        context.report({ node, message });
      }
    };
    return {
      ImportDeclaration: (node) => {
        reportZustand(node, node.source);
      },
      ExportNamedDeclaration: (node) => {
        reportZustand(node, node.source);
      },
      ExportAllDeclaration: (node) => {
        reportZustand(node, node.source);
      },
      ImportExpression: (node) => {
        reportZustand(node, node.source);
      },
    };
  },
});
