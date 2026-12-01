# shellcheck shell=bash

WAIT_SECONDS="${AMBER_ROW_WAIT_SECONDS:-20}"

deploy_job() { workflow_name ci.yml deploy; }

github() { gh api "repos/$REPOSITORY/$1" "${@:2}"; }

me() { gh api user | jq -r .login; }

required_checks() {
  local sha check excluded=()
  sha=$(github "pulls?state=closed&base=main&sort=updated&direction=desc&per_page=20" | jq -r '[.[] | select(.merged_at)][0].head.sha')
  while read -r check; do excluded+=(-e "$check"); done < <(deploy_job; workflow_job_names preview.yml)
  github "commits/$sha/check-runs?per_page=100" | jq -r '.check_runs[].name' | { grep -vxF "${excluded[@]}" || true; } | sort -u
}

protect_main() {
  jq -n --args '{
    required_status_checks: { strict: true, checks: [$ARGS.positional[] | { context: . }] },
    enforce_admins: true,
    required_pull_request_reviews: { required_approving_review_count: 0, require_code_owner_reviews: false, dismiss_stale_reviews: false },
    restrictions: null,
    allow_force_pushes: false,
    allow_deletions: false
  }' "$@" | github branches/main/protection --method PUT --input - >/dev/null
}

# cron_changer WORKFLOW [REF] names the GitHub user of the commit that last changed the workflow's cron line.
cron_changer() {
  local workflow="$1" ref="${2:-origin/main}" sha
  sha=$(git -C "$REPOSITORY_ROOT" blame --porcelain -L '/cron:/,+1' "$ref" -- "$workflow" | head -n1 | cut -d' ' -f1)
  github "commits/$sha" | jq -r '.author.login // empty'
}

_latest_dispatched_run() {
  github "actions/workflows/$1/runs?event=workflow_dispatch&branch=main&per_page=1" | jq -r '.workflow_runs[0].id // empty'
}

# dispatch_workflow FILE [input=value]... starts the workflow on main and prints the id of its run.
dispatch_workflow() {
  local workflow="$1" before latest input fields=(-f ref=main)
  shift
  for input in "$@"; do fields+=(-f "inputs[${input%%=*}]=${input#*=}"); done
  before=$(_latest_dispatched_run "$workflow")
  github "actions/workflows/$workflow/dispatches" --method POST "${fields[@]}" >/dev/null
  while latest=$(_latest_dispatched_run "$workflow") && [[ -z "$latest" || "$latest" == "$before" ]]; do
    sleep "$WAIT_SECONDS"
  done
  printf '%s\n' "$latest"
}

# wait_for_run RUN [ATTEMPT] waits until the run (at least that attempt) is completed; succeeds only on success.
wait_for_run() {
  local run="$1" attempt="${2:-0}" state
  while state=$(github "actions/runs/$run") &&
    [[ "$(jq -r .status <<<"$state")" != "completed" || "$(jq -r '.run_attempt // 0' <<<"$state")" -lt "$attempt" ]]; do
    note "run $run: $(jq -r .status <<<"$state") …"
    sleep "$WAIT_SECONDS"
  done
  local conclusion
  conclusion=$(jq -r .conclusion <<<"$state")
  note "run $run: $conclusion  https://github.com/$REPOSITORY/actions/runs/$run"
  [[ "$conclusion" == "success" ]]
}

_jobs() { github "actions/runs/$1/jobs?per_page=100"; }

# step_conclusion RUN WORKFLOW JOB_ID STEP_ID
step_conclusion() {
  local job step
  job=$(workflow_name "$2" "$3")
  step=$(workflow_name "$2" "$3" "$4")
  _jobs "$1" | jq -r --arg job "$job" --arg step "$step" '.jobs[] | select(.name == $job) | .steps[] | select(.name == $step) | .conclusion'
}

rerun_job() {
  local run="$1" job attempt
  job=$(_jobs "$run" | jq -r --arg job "$2" '.jobs[] | select(.name == $job) | .id')
  attempt=$(github "actions/runs/$run" | jq -r '.run_attempt // 1')
  github "actions/jobs/$job/rerun" --method POST >/dev/null
  wait_for_run "$run" $((attempt + 1))
}

main_runs() {
  github "actions/workflows/$1/runs?branch=main&event=push&per_page=$2" | jq -r '.workflow_runs[].id'
}

latest_green_main_run() {
  github "actions/workflows/$1/runs?branch=main&event=push&status=success&per_page=1" | jq -r '.workflow_runs[0].id // empty'
}

# deleted_images RUN prints the "Deleting <repository> <image>" lines of the run's deploy job log.
deleted_images() {
  local job
  job=$(_jobs "$1" | jq -r --arg job "$(deploy_job)" '.jobs[] | select(.name == $job) | .id')
  [[ -n "$job" ]] || return 0
  github "actions/jobs/$job/logs" 2>/dev/null | grep -o 'Deleting [^ ]* [^ ]* (.*)' || true
}

artifact_retention_days() {
  github "actions/runs/$1/artifacts" | jq -r --arg name "$2" \
    '.artifacts[] | select(.name == $name) | ((.expires_at | fromdate) - (.created_at | fromdate)) / 86400 | round'
}
