import { ruleTesterFor } from "./ruleTester.ts";
import { routeExportsOnlyRoute } from "../routeExportsOnlyRoute.ts";

const ruleTester = ruleTesterFor("tsx");

const onlyRoute = /export only `Route`.*feature/su;

ruleTester.run("route-exports-only-route", routeExportsOnlyRoute, {
  valid: [
    'export const Route = createFileRoute("/")({ component: Page }); function Page() { return null; }',
    "interface Context { id: string } export const Route = createRootRouteWithContext<Context>()({});",
  ],
  invalid: [
    { code: "export function Page() { return null; }", errors: [{ message: onlyRoute }] },
    { code: "export const Route = 1, loader = 2;", errors: [{ message: onlyRoute }] },
    { code: "export interface RouterContext { id: string }", errors: [{ message: onlyRoute }] },
    { code: "export type Search = { page: number };", errors: [{ message: onlyRoute }] },
    { code: "export default function Page() { return null; }", errors: [{ message: onlyRoute }] },
    { code: 'export * from "../features/status/statusQueries";', errors: [{ message: onlyRoute }] },
    { code: "const Route = 1; const page = 2; export { Route, page };", errors: [{ message: onlyRoute }] },
    { code: "export let Route = 1;", errors: [{ message: /const/u }] },
  ],
});
