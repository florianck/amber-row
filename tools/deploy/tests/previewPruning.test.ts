import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { type Deployment, deployPreview, type HostState, runPreviewCommand, vercelProject } from "./previewCommand.ts";

const deployment = (uid: string, pullRequest: number | undefined, overrides: Partial<Deployment> = {}): Deployment => ({
  uid,
  url: `${uid}.vercel.app`,
  projectId: vercelProject.VERCEL_PROJECT_ID,
  ownerId: vercelProject.VERCEL_ORG_ID,
  target: null,
  meta: pullRequest === undefined ? {} : { pullRequest: String(pullRequest) },
  created: 100,
  ...overrides,
});

const remaining = (hosts: HostState): string[] => (hosts.deployments ?? []).map(({ uid }) => uid).sort();

describe("deploy-preview prunes the pull request's older deployments", { concurrency: true }, () => {
  const older = [
    deployment("dpl_old1", 7, { created: 1 }),
    deployment("dpl_old2", 7, { created: 2 }),
    deployment("dpl_other", 8, { created: 3 }),
    deployment("dpl_unlabelled", undefined, { created: 4 }),
    deployment("dpl_production", 7, { created: 5, target: "production" }),
  ];

  test("keeps the one just deployed and everything that is not an older preview of this pull request", async () => {
    const { status, output, hosts: after } = await deployPreview({ hostState: { deployments: older } });

    assert.equal(status, 0, output);
    assert.deepEqual(remaining(after), ["dpl_new1", "dpl_other", "dpl_production", "dpl_unlabelled"]);
    assert.match(output, /Deleted 2 preview deployments: .*dpl_old2.*dpl_old1/u);
  });

  test("deletes only after the new preview has its address", async () => {
    const { calls } = await deployPreview({ hostState: { deployments: older } });

    const aliased = calls.findIndex((call) => call.startsWith("vercel alias set"));
    const deleted = calls.findIndex((call) => call.includes("-X DELETE"));
    assert.ok(aliased >= 0 && aliased < deleted, calls.join("\n"));
  });

  test("stays successful and warns when a deletion fails", async () => {
    const { status, output, hosts: after } = await deployPreview({
      hostState: { deployments: older },
      env: { FAKE_UNDELETABLE: "dpl_old2" },
    });

    assert.equal(status, 0, output);
    assert.match(output, /^::warning title=Old previews not deleted::.*dpl_old2/mu);
    assert.deepEqual(remaining(after), ["dpl_new1", "dpl_old2", "dpl_other", "dpl_production", "dpl_unlabelled"]);
    assert.equal(after.comments?.length, 1);
  });
});

describe("remove-preview prunes the previews of closed pull requests", { concurrency: true }, () => {
  const removePreview = (deployments: Deployment[], { env = {}, open = [8] }: { env?: Record<string, string>; open?: number[] } = {}) =>
    runPreviewCommand(["remove-preview", "--pull-request", "7"], { hostState: { deployments, openPullRequests: open }, env });

  const deployments = [
    deployment("dpl_closed_now", 7, { created: 1 }),
    deployment("dpl_closed_before", 6, { created: 2 }),
    deployment("dpl_open", 8, { created: 3 }),
  ];

  test("deletes every preview that belongs to no open pull request", async () => {
    const { status, output, hosts } = await removePreview(deployments);

    assert.equal(status, 0, output);
    assert.deepEqual(remaining(hosts), ["dpl_open"]);
    assert.match(output, /Deleted 2 preview deployments: .*dpl_closed_before.*dpl_closed_now/u);
  });

  test("counts the pull request being closed as closed even while GitHub still lists it as open", async () => {
    const { hosts } = await removePreview(deployments, { open: [7, 8] });

    assert.deepEqual(remaining(hosts), ["dpl_open"]);
  });

  test("reads every page of the deployment list", async () => {
    const { status, output, hosts } = await removePreview(deployments, { env: { FAKE_PAGE_SIZE: "1" } });

    assert.equal(status, 0, output);
    assert.deepEqual(remaining(hosts), ["dpl_open"]);
  });

  test("never deletes a production deployment, whatever its metadata says", async () => {
    const { status, output, hosts, calls } = await removePreview([
      deployment("dpl_production", 6, { target: "production" }),
      deployment("dpl_unlabelled_production", undefined, { target: "production" }),
      deployment("dpl_staging", 6, { target: "staging" }),
    ]);

    assert.equal(status, 0, output);
    assert.equal(remaining(hosts).length, 3);
    assert.ok(!calls.some((call) => call.includes("-X DELETE")), calls.join("\n"));
  });

  test("touches only the configured project of the configured team", async () => {
    const { hosts, calls } = await removePreview([
      deployment("dpl_other_project", 6, { projectId: "prj_other" }),
      deployment("dpl_other_team", 6, { ownerId: "team_other" }),
    ]);

    assert.deepEqual(remaining(hosts), ["dpl_other_project", "dpl_other_team"]);
    assert.ok(calls.includes("vercel api /v6/deployments?projectId=prj_amber&teamId=team_amber&limit=100 --raw"), calls.join("\n"));
  });

  test("leaves a deployment without pull request metadata and says so", async () => {
    const { status, output, hosts } = await removePreview([deployment("dpl_unlabelled", undefined)]);

    assert.equal(status, 0, output);
    assert.deepEqual(remaining(hosts), ["dpl_unlabelled"]);
    assert.match(output, /dpl_unlabelled.*no pullRequest metadata/u);
  });

  test("deletes nothing when the open pull requests cannot be read", async () => {
    const { status, hosts, neon } = await removePreview(deployments, { env: { FAKE_PULLS_EXIT_CODE: "1" } });

    assert.equal(status, 1);
    assert.equal(remaining(hosts).length, 3);
    assert.equal(neon.branches.length, 1);
  });

  test("counts an already deleted deployment as deleted", async () => {
    const { status, output } = await removePreview(deployments, { env: { FAKE_ALREADY_DELETED: "dpl_closed_now" } });

    assert.equal(status, 0, output);
  });

  test("removes the address, attempts every deletion and then fails", async () => {
    const { status, output, hosts, calls, neon } = await removePreview(deployments, { env: { FAKE_UNDELETABLE: "dpl_closed_before" } });

    assert.equal(status, 1);
    assert.deepEqual(remaining(hosts), ["dpl_closed_before", "dpl_open"]);
    assert.match(output, /Could not delete 1 preview deployment.*dpl_closed_before/u);
    assert.equal(neon.branches.length, 1);
    const aliasRemoved = calls.findIndex((call) => call.startsWith("vercel alias rm amber-row-pr-7.vercel.app"));
    assert.ok(aliasRemoved >= 0 && aliasRemoved < calls.findIndex((call) => call.includes("-X DELETE")), calls.join("\n"));
  });
});
