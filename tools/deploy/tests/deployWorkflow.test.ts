import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "yaml";
import { isRequiredBy, isUsedBy, readProductionSettings } from "../src/workflowSettings.ts";

type Step = { id?: string; name?: string; run?: string; if?: string; env?: Record<string, string> };
type Job = { if?: string; needs?: string[]; environment?: string; env?: Record<string, string>; steps: Step[] };

const workflow = parse(readFileSync(new URL("../../../.github/workflows/ci.yml", import.meta.url), "utf8")) as {
  jobs: Record<string, Job>;
};
const deploy = workflow.jobs["deploy"];
const steps = deploy?.steps ?? [];
const stepIndex = (id: string): number => steps.findIndex((step) => step.id === id || step.name === id);

describe("the production deploy job", () => {
  test("needs every job that runs on a push to main", () => {
    const pushJobs = Object.entries(workflow.jobs)
      .filter(([name, job]) => name !== "deploy" && !(job.if ?? "").includes("github.event_name == 'pull_request'"))
      .map(([name]) => name);

    assert.deepEqual([...(deploy?.needs ?? [])].sort(), pushJobs.sort());
  });

  test("runs only on main in the production environment", () => {
    assert.equal(deploy?.if, "github.event_name == 'push' && github.ref == 'refs/heads/main'");
    assert.equal(deploy?.environment, "production");
  });

  test("hands every required GitHub environment setting to the configuration check", () => {
    const configurationEnvironment = { ...deploy?.env, ...steps[stepIndex("configuration")]?.env };
    const expected = readProductionSettings()
      .filter(isRequiredBy("deploy"))
      .map(({ name }) => name);

    assert.deepEqual(
      expected.filter((name) => !(configurationEnvironment[name] ?? "").includes(name)),
      [],
    );
  });

  test("deploys, then migrates, then promotes, with nothing that lets a failed migration through", () => {
    const migrate = stepIndex("migrate");

    assert.ok(stepIndex("deploy") < migrate && migrate < stepIndex("promote"));
    for (const step of steps.slice(migrate, stepIndex("promote") + 1)) {
      assert.equal(step.if, "steps.configuration.outputs.configured == 'true'");
    }
  });

  test("uploads the source maps of the same release build Vercel ships, after checking that production serves it", () => {
    const upload = steps[stepIndex("source-maps")]?.run ?? "";
    const dockerfile = readFileSync(new URL("../../../Dockerfile", import.meta.url), "utf8");
    const releaseBuild = readFileSync(new URL("../../../src/ClientApp/scripts/releaseBuild.ts", import.meta.url), "utf8");

    assert.match(dockerfile, /npm run build:release/u);
    assert.match(dockerfile, /^FROM scratch AS source-maps$/mu);
    assert.match(upload, /--target source-maps/u);
    assert.match(upload, /--build-arg "BUILD_VERSION=\$GITHUB_SHA"/u);
    assert.doesNotMatch(upload, /vite build/u);
    assert.ok(upload.indexOf("check-shipped-bundle") > 0 && upload.indexOf("check-shipped-bundle") < upload.indexOf("sourcemaps upload"));
    assert.ok(releaseBuild.includes(`sentryCliVersion = "${deploy?.env?.["SENTRY_CLI_VERSION"]}"`), "one @sentry/cli version");
  });

  test("fails loudly with the way back when production does not pass the smoke check", () => {
    const run = steps[stepIndex("smoke-check")]?.run ?? "";

    assert.match(run, /smoke-check .*\|\| \{/u);
    assert.match(run, /::error.*vercel rollback/u);
    assert.match(run, /exit 1/u);
  });

  test("hands the commit to Vercel's image build through build-version, since that build takes no build args", () => {
    const run = steps[stepIndex("deploy")]?.run ?? "";
    const dockerfile = readFileSync(new URL("../../../Dockerfile", import.meta.url), "utf8");
    const publishReadsTheFile = /COPY build-version \/build-version\nRUN if \[ "\$BUILD_VERSION" = local \]; then BUILD_VERSION=\$\(cat \/build-version\); fi/u;

    assert.ok(run.indexOf(`printf '%s\\n' "$GITHUB_SHA" > build-version`) >= 0, run);
    assert.ok(run.indexOf("> build-version") < run.indexOf("vercel deploy"));
    assert.doesNotMatch(run, /--build-env/u);
    assert.match(dockerfile, publishReadsTheFile);
    assert.match(dockerfile, /^COPY build-version \/repo\/build-version$/mu, "the release build reads it two levels up");
    assert.equal(readFileSync(new URL("../../../build-version", import.meta.url), "utf8"), "local\n");
  });

  test("migrates through the deploy tool, which keeps the database password out of every command line", () => {
    const migrate = steps[stepIndex("migrate")];

    assert.equal(migrate?.run, 'node tools/deploy/src/cli.ts migrate --migration-bundle "$RUNNER_TEMP/migration-bundle/efbundle"');
    assert.match(migrate?.env?.["NEON_DIRECT_CONNECTION_STRING"] ?? "", /secrets\.NEON_DIRECT_CONNECTION_STRING/u);
    assert.deepEqual(
      steps.filter((step) => /--connection\s+"?\$NEON/u.test(step.run ?? "")),
      [],
    );
  });

  test("uploads the PWA source maps after the promotion only when the Sentry auth token exists", () => {
    const upload = steps[stepIndex("source-maps")];
    const optionalSettings = readProductionSettings()
      .filter((setting) => isUsedBy("deploy")(setting) && setting.optional === true)
      .map(({ name }) => name);

    assert.ok(stepIndex("promote") < stepIndex("sentry") && stepIndex("sentry") < stepIndex("source-maps"));
    assert.match(steps[stepIndex("sentry")]?.env?.["SENTRY_AUTH_TOKEN"] ?? "", /secrets\.SENTRY_AUTH_TOKEN/u);
    assert.equal(upload?.if, "steps.configuration.outputs.configured == 'true' && steps.sentry.outputs.configured == 'true'");
    assert.deepEqual(
      optionalSettings.filter((name) => !(upload?.env?.[name] ?? "").includes(name)),
      [],
    );
  });
});
