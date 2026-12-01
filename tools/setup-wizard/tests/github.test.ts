import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { commandLine, newHome, runWizard } from "./wizard.ts";

const api = "gh api repos/florianck/amber-row";

// A pre-commit hook runs the tests with GIT_DIR and GIT_INDEX_FILE of the repository being committed to.
const outsideAnyHook = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));

describe("branch protection", () => {
  test("requires the checks of the newest merged pull request, without the production deploy and the preview jobs", async () => {
    const run = await runWizard("required_checks", {
      replies: [
        { command: `${api}/pulls?state=closed`, stdout: [{ merged_at: null, head: { sha: "unmerged" } }, { merged_at: "2026-11-30T10:00:00Z", head: { sha: "abc" } }] },
        {
          command: `${api}/commits/abc/check-runs`,
          stdout: {
            check_runs: [
              { name: "Frontend" },
              { name: "Check the preview configuration" },
              { name: "Build the pull request's migration bundle" },
              { name: "Deploy the preview" },
              { name: "Backend" },
              { name: "Deploy to production" },
              { name: "Remove the preview" },
              { name: "Backend" },
            ],
          },
        },
      ],
    });

    assert.equal(run.stdout, "Backend\nFrontend\n");
  });

  test("protects main with up-to-date branches, every given check and no approving review", async () => {
    const run = await runWizard("protect_main Backend Frontend");

    const call = run.calls[0];
    assert.equal(call && commandLine(call), `${api}/branches/main/protection --method PUT --input -`);
    assert.deepEqual(JSON.parse(call?.stdin ?? ""), {
      required_status_checks: { strict: true, checks: [{ context: "Backend" }, { context: "Frontend" }] },
      enforce_admins: true,
      required_pull_request_reviews: { required_approving_review_count: 0, require_code_owner_reviews: false, dismiss_stale_reviews: false },
      restrictions: null,
      allow_force_pushes: false,
      allow_deletions: false,
    });
  });
});

describe("scheduled workflow failure e-mails", () => {
  test("names the GitHub user who last changed the cron line of a workflow", async () => {
    const home = newHome();
    const repository = join(home, "repository");
    mkdirSync(join(repository, ".github/workflows"), { recursive: true });
    const git = (...args: string[]) => execFileSync("git", ["-C", repository, ...args], { encoding: "utf8", env: outsideAnyHook }).trim();
    git("init", "--quiet");
    git("config", "user.email", "agent@example.com");
    git("config", "user.name", "Agent");
    const workflow = join(repository, ".github/workflows/backup.yml");
    writeFileSync(workflow, 'on:\n  schedule:\n    - cron: "17 2 * * *"\n');
    git("add", ".");
    git("commit", "--quiet", "-m", "cron");
    const cronCommit = git("rev-parse", "HEAD");
    writeFileSync(workflow, 'on:\n  schedule:\n    - cron: "17 2 * * *"\n  workflow_dispatch:\n');
    git("commit", "--quiet", "-am", "dispatch");

    const run = await runWizard(`REPOSITORY_ROOT="${repository}"; cron_changer .github/workflows/backup.yml HEAD`, {
      home,
      replies: [{ command: `${api}/commits/${cronCommit}`, stdout: { author: { login: "florianck" } } }],
    });

    assert.equal(run.stdout, "florianck\n");
  });
});

describe("workflow runs", () => {
  test("starts a workflow on main and names the run it started", async () => {
    const run = await runWizard("dispatch_workflow photo-sweep.yml", {
      replies: [
        { command: `${api}/actions/workflows/photo-sweep.yml/dispatches`, stdout: "" },
        {
          command: `${api}/actions/workflows/photo-sweep.yml/runs`,
          outputs: [{ workflow_runs: [{ id: 7 }] }, { workflow_runs: [{ id: 7 }] }, { workflow_runs: [{ id: 9 }] }],
        },
      ],
    });

    assert.equal(run.stdout, "9\n");
    assert.ok(run.calls.some((call) => commandLine(call) === `${api}/actions/workflows/photo-sweep.yml/dispatches --method POST -f ref=main`));
  });

  test("passes workflow inputs", async () => {
    const run = await runWizard("dispatch_workflow autofill-eval.yml model=claude-sonnet-5-5", {
      replies: [{ command: `${api}/actions/workflows/autofill-eval.yml/runs`, outputs: [{ workflow_runs: [] }, { workflow_runs: [{ id: 3 }] }] }],
    });

    assert.equal(run.stdout, "3\n");
    assert.ok(run.calls.some((call) => commandLine(call).endsWith("dispatches --method POST -f ref=main -f inputs[model]=claude-sonnet-5-5")));
  });

  test("waits until a run is completed and succeeds only when it succeeded", async () => {
    const replies = (conclusion: string) => [
      { command: `${api}/actions/runs/9`, outputs: [{ status: "queued" }, { status: "in_progress" }, { status: "completed", conclusion }] },
    ];
    const green = await runWizard("wait_for_run 9", { replies: replies("success") });
    const red = await runWizard("wait_for_run 9", { replies: replies("failure") });

    assert.equal(green.status, 0);
    assert.notEqual(red.status, 0);
    assert.match(red.stdout, /failure/u);
  });

  test("reads the conclusion of one step of one job, both named by their ids in the workflow", async () => {
    const run = await runWizard("step_conclusion 9 ci.yml deploy promote", {
      replies: [
        {
          command: `${api}/actions/runs/9/jobs`,
          stdout: {
            jobs: [
              { name: "Backend", steps: [{ name: "Promote the deployment to the production domain", conclusion: "skipped" }] },
              { name: "Deploy to production", steps: [{ name: "Promote the deployment to the production domain", conclusion: "success" }] },
            ],
          },
        },
      ],
    });

    assert.equal(run.stdout, "success\n");
  });

  test("re-runs one job of a run and waits for that attempt", async () => {
    const run = await runWizard('rerun_job 9 "Deploy to production"', {
      replies: [
        { command: `${api}/actions/runs/9/jobs`, stdout: { jobs: [{ id: 41, name: "Deploy to production", steps: [] }] } },
        {
          command: `${api}/actions/runs/9`,
          outputs: [
            { run_attempt: 1, status: "completed", conclusion: "success" },
            { run_attempt: 1, status: "completed", conclusion: "success" },
            { run_attempt: 2, status: "in_progress" },
            { run_attempt: 2, status: "completed", conclusion: "success" },
          ],
        },
      ],
    });

    assert.equal(run.status, 0);
    assert.ok(run.calls.some((call) => commandLine(call) === `${api}/actions/jobs/41/rerun --method POST`));
  });

  test("tells how many days an artifact is kept", async () => {
    const run = await runWizard("artifact_retention_days 9 database-backup", {
      replies: [
        {
          command: `${api}/actions/runs/9/artifacts`,
          stdout: { artifacts: [{ name: "database-backup", created_at: "2026-11-30T02:20:00Z", expires_at: "2026-12-30T02:20:05Z" }] },
        },
      ],
    });

    assert.equal(run.stdout, "30\n");
  });

  test("lists the newest CI runs on main, newest first", async () => {
    const run = await runWizard("main_runs ci.yml 2", {
      replies: [{ command: `${api}/actions/workflows/ci.yml/runs?branch=main&event=push&per_page=2`, stdout: { workflow_runs: [{ id: 12 }, { id: 11 }] } }],
    });

    assert.equal(run.stdout, "12\n11\n");
  });

  test("names the images the deploy job's pruning deleted", async () => {
    const run = await runWizard("deleted_images 9", {
      replies: [
        { command: `${api}/actions/runs/9/jobs`, stdout: { jobs: [{ id: 41, name: "Deploy to production", steps: [] }] } },
        {
          command: `${api}/actions/jobs/41/logs`,
          stdout:
            "2026-11-30T10:00:00.0Z Deleting dockerfile img_1 (untagged)\n2026-11-30T10:00:01.0Z 1 images remain in dockerfile.\n",
        },
      ],
    });

    assert.equal(run.stdout, "Deleting dockerfile img_1 (untagged)\n");
  });

  test("names the newest green CI run on main, whose deploy job can run again", async () => {
    const run = await runWizard("latest_green_main_run ci.yml", {
      replies: [{ command: `${api}/actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=1`, stdout: { workflow_runs: [{ id: 15 }] } }],
    });

    assert.equal(run.stdout, "15\n");
  });
});

