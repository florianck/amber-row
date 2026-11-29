import { execFileSync } from "node:child_process";

const generatedPaths = ["src/apiClient/generated", "src/app/routeTree.gen.ts"];

execFileSync("npm", ["run", "--silent", "generate:api"], { stdio: ["ignore", "ignore", "inherit"] });
execFileSync("npm", ["run", "--silent", "generate:routes"], { stdio: ["ignore", "ignore", "inherit"] });

const drift = execFileSync("git", ["status", "--porcelain", "--", ...generatedPaths], { encoding: "utf8" });
if (drift !== "") {
  const diff = execFileSync("git", ["diff", "--", ...generatedPaths], { encoding: "utf8" });
  process.stderr.write(
    [
      "Generated code does not match its source:",
      drift,
      diff,
      "Never edit src/apiClient/generated/ or src/app/routeTree.gen.ts by hand.",
      "Change the backend endpoints (dotnet build rewrites src/AmberRow.Api/openapi.json) or the files in src/routes/,",
      "then run `npm run generate:api` and `npm run generate:routes` and commit the result.",
      "",
    ].join("\n"),
  );
  process.exitCode = 1;
}
