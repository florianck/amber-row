# shellcheck shell=bash

_workflow_names() {
  node --input-type=module --eval '
    import { readFileSync } from "node:fs";
    import { createRequire } from "node:module";
    const [root, file, job, step] = process.argv.slice(1);
    const { parse } = createRequire(root + "/package.json")("yaml");
    const { jobs } = parse(readFileSync(root + "/.github/workflows/" + file, "utf8"));
    const names = job === "" ? Object.values(jobs).map(({ name }) => name)
      : [step === "" ? jobs[job]?.name : jobs[job]?.steps.find(({ id }) => id === step)?.name];
    if (names.some((name) => name === undefined)) {
      throw new Error(file + " has no " + job + " " + step);
    }
    console.log(names.join("\n"));
  ' "$REPOSITORY_ROOT" "$@"
}

# workflow_name FILE JOB [STEP] prints the name of the job, or of its step with that id.
workflow_name() { _workflow_names "$1" "$2" "${3:-}"; }

workflow_job_names() { _workflow_names "$1" "" ""; }
