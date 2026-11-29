import { type ESTree, defineRule } from "@oxlint/plugins";

const onlyRoute =
  "Route files export only `Route` (spec #32), so TanStack Router can split them. Move components, loaders' helpers and types into the feature that owns them and import them here.";
const routeIsConst = "Export `Route` as `export const Route = ...`, never let or var.";

function exportedName(specifier: ESTree.ExportSpecifier): string {
  return specifier.exported.type === "Identifier" ? specifier.exported.name : specifier.exported.value;
}

function declaresOnlyRoute(declaration: ESTree.VariableDeclaration): boolean {
  return declaration.declarations.every(
    (declarator) => declarator.id.type === "Identifier" && declarator.id.name === "Route",
  );
}

export const routeExportsOnlyRoute = defineRule({
  meta: { type: "problem", docs: { description: "A route file exports nothing but `Route`." } },
  create(context) {
    const reportNamedExport = (node: ESTree.ExportNamedDeclaration): void => {
      const { declaration } = node;
      if (declaration === null) {
        for (const specifier of node.specifiers) {
          if (exportedName(specifier) !== "Route") {
            context.report({ node: specifier, message: onlyRoute });
          }
        }
        return;
      }
      if (declaration.type !== "VariableDeclaration" || !declaresOnlyRoute(declaration)) {
        context.report({ node, message: onlyRoute });
      } else if (declaration.kind !== "const") {
        context.report({ node, message: routeIsConst });
      }
    };
    return {
      ExportNamedDeclaration: reportNamedExport,
      ExportDefaultDeclaration: (node) => {
        context.report({ node, message: onlyRoute });
      },
      ExportAllDeclaration: (node) => {
        context.report({ node, message: onlyRoute });
      },
    };
  },
});
