import { type ICruiseResult, type IForbiddenRuleType, cruise } from "dependency-cruiser";

export interface DependencyViolation {
  rule: string;
  from: string;
  to: string;
  message: string;
}

const sharedModules = "components|i18n|state|apiClient";
const aModule = `^src/(features/[^/]+|${sharedModules}|app|routes|testing)/`;
const aModuleSubfolder = `${aModule}[^/]+/`;
const aTestFile = "(^|/)tests/";
const aHandlersFile = "Handlers\\.ts$";
const dataContracts = "^src/apiClient/generated/data-contracts\\.ts$";

const rules: IForbiddenRuleType[] = [
  {
    name: "routes-below-app",
    comment:
      "Routes never import app (ADR-0009: app → routes → features → shared). Put what the route needs in a feature or a shared module; the router context type lives in routes/__root.tsx.",
    from: { path: "^src/routes/" },
    to: { path: "^src/app/" },
  },
  {
    name: "features-below-routes",
    comment:
      "Features never import routes or app (ADR-0009). Pass what the feature needs as props or read it from the URL in the route, and combine features in the route.",
    from: { path: "^src/features/" },
    to: { path: "^src/(app|routes)/" },
  },
  {
    name: "shared-modules-below-features",
    comment: `The shared modules (${sharedModules}) never import features, routes or app (ADR-0009). Move the code into the feature that owns it, or take it as a parameter.`,
    from: { path: `^src/(${sharedModules})/` },
    to: { path: "^src/(app|routes|features)/" },
  },
  {
    name: "feature-imports-another-only-through-queries",
    comment:
      "A feature imports another feature only through its *Queries.ts entry, for cache invalidation (ADR-0009). To show UI from two features together, combine them in a route.",
    from: { path: "^src/features/([^/]+)/" },
    to: {
      path: "^src/features/",
      pathNot: [
        "^src/features/$1/",
        "^src/features/[^/]+/[^/]+Queries\\.ts$",
        `^src/features/[^/]+/[^/]+${aHandlersFile}`,
      ],
    },
  },
  {
    name: "module-subfolders-are-private",
    comment:
      "A module's root files are its entry points and every subfolder is private to it. Import the root file that exposes what you need, or add it to one.",
    from: { path: aModule },
    to: { path: aModuleSubfolder, pathNot: ["^src/$1/", dataContracts] },
  },
  {
    name: "tests-import-only-entry-points",
    comment:
      "A test imports only a module's root files, even of its own module, so it survives any refactor of the internals. Test the behaviour through the entry point.",
    from: { path: aTestFile },
    to: { path: aModuleSubfolder, pathNot: [aTestFile, dataContracts] },
  },
  {
    name: "only-tests-import-tests",
    comment: "A tests/ folder is reachable only from tests. Move shared production code to a root file of the module.",
    from: { pathNot: aTestFile },
    to: { path: aTestFile },
  },
  {
    name: "only-tests-import-handlers",
    comment:
      "MSW handlers (*Handlers.ts) are test-only. Production code calls the API through the feature's *Queries.ts.",
    from: { pathNot: [aTestFile, aHandlersFile, "^src/testing/"] },
    to: { path: aHandlersFile },
  },
  {
    name: "only-tests-import-testing",
    comment: "src/testing/ is test support. Production code never imports it.",
    from: { pathNot: [aTestFile, "^src/testing/"] },
    to: { path: "^src/testing/" },
  },
  {
    name: "generated-client-only-through-its-instance",
    comment:
      "The generated API client is used at runtime only through the hand-written instance in src/apiClient/apiClient.ts (ADR-0009). Import the API object from there; import the generated data contracts with `import type`.",
    from: { pathNot: "^src/apiClient/" },
    to: { path: "^src/apiClient/generated/", dependencyTypesNot: ["type-only"] },
  },
  {
    name: "no-runtime-cycles",
    comment:
      "Runtime import cycles are not allowed; type-only cycles are. Move the shared piece into its own root file.",
    from: {},
    to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
  },
  {
    name: "no-unresolvable-imports",
    comment: "This import does not resolve. Fix the path or add the package to package.json.",
    from: {},
    to: { couldNotResolve: true },
  },
  {
    name: "app-code-uses-no-dev-dependencies",
    comment:
      "Production code imports only packages from `dependencies`. Move the package there, or keep its use in tests, handlers or src/testing/.",
    from: { path: "^src/", pathNot: [aTestFile, aHandlersFile, "^src/testing/"] },
    to: { dependencyTypes: ["npm-dev"], dependencyTypesNot: ["type-only"] },
  },
];

const messages = new Map(rules.map((rule) => [rule.name, rule.comment ?? ""]));

function sortKey({ from, to, rule }: DependencyViolation): string {
  return [from, to, rule].join("\0");
}

function toViolations(result: ICruiseResult): DependencyViolation[] {
  return result.summary.violations
    .map(({ rule, from, to }) => ({ rule: rule.name, from, to, message: messages.get(rule.name) ?? "" }))
    .toSorted((one, other) => sortKey(one).localeCompare(sortKey(other)));
}

export async function findDependencyViolations(
  root: string,
  paths: readonly string[] = ["src"],
): Promise<DependencyViolation[]> {
  const { output } = await cruise([...paths], {
    baseDir: root,
    parser: "swc",
    validate: true,
    ruleSet: { forbidden: rules.map((rule) => ({ ...rule, severity: "error" })) },
    doNotFollow: { path: "node_modules" },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "node", "default", "types"] },
  });
  if (typeof output === "string") {
    throw new TypeError("dependency-cruiser returned formatted output instead of a cruise result.");
  }
  return toViolations(output);
}
