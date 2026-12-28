# shellcheck shell=bash
# The deploy half of the production section: the first deploys and every row of ADR-0021's "Unverified" table.

DEPLOY_STEPS=(deploy migrate promote smoke-check)
COLD_START_IDLE_SECONDS=300

_production_deploy_stages() {
  stage "First deploy"
  _production_first_deploy

  stage "Function region"
  _production_function_region

  stage "Cold start after five idle minutes"
  _production_cold_start

  stage "Photo sweep, photo CORS and the first Owner"
  _production_sweep_and_first_owner
}

# _production_deploy LABEL re-runs the deploy job and records whether every deploy step succeeded.
_production_deploy() {
  local label="$1" run step conclusion failed=()
  run=$(latest_green_main_run ci.yml)
  rerun_job "$run" "$(deploy_job)" || true
  for step in "${DEPLOY_STEPS[@]}"; do
    conclusion=$(step_conclusion "$run" ci.yml deploy "$step")
    [[ "$conclusion" == "success" ]] || failed+=("$(workflow_name ci.yml deploy "$step"): ${conclusion:-missing}")
  done
  if ((${#failed[@]} == 0)); then
    record_check production "$label" pass "deploy → migrations → promote → smoke check, run $run"
    remember LAST_DEPLOY_AT "$(date +%s)"
  else
    record_check production "$label" fail "$(printf '%s; ' "${failed[@]}")"
    note "https://github.com/$REPOSITORY/actions/runs/$run"
    return 1
  fi
}

_production_first_deploy() {
  say "The deploy job of the newest CI run on main now finds every setting and deploys for real."
  if ! _production_deploy "First deploy"; then
    record_check production "--skip-domain and promote on Hobby (ADR-0021)" fail "the first deploy did not get through"
    reopen ADR-0021 "if 'Deploy without moving the production domain' or 'Promote' failed, deploy with 'vercel deploy --prod' after the migration."
    return 1
  fi
  record_check production "--skip-domain and promote on Hobby (ADR-0021)" pass "both steps succeeded"
  revoke_superseded_photo_keys
}

_production_function_region() {
  local region
  if ! region=$(function_region "$(recall PUBLIC_BASE_URL)"); then
    record_check production "fra1 for container functions (ADR-0021)" fail "production's status endpoint did not answer; see above"
    return 0
  fi
  if [[ "$region" == "fra1" ]]; then
    record_check production "fra1 for container functions (ADR-0021)" pass "x-vercel-id names fra1"
  else
    record_check production "fra1 for container functions (ADR-0021)" fail "the function ran in ${region:-an unknown region}"
    reopen ADR-0021 "accept $region and measure the Menu's latency from Germany."
  fi
}

_production_cold_start() {
  local seconds
  wait_until $(($(recall LAST_DEPLOY_AT) + COLD_START_IDLE_SECONDS)) "five idle minutes are over"
  if ! seconds=$(seconds_to_answer "$(recall PUBLIC_BASE_URL)"); then
    record_check production "Cold start after 5 idle minutes (ADR-0021)" fail "production's status endpoint did not answer; see above"
    return 0
  fi
  remember COLD_START_CHECKED_AT "$(date +%s)"
  if within_seconds "$seconds" "$COLD_START_LIMIT_SECONDS"; then
    record_check production "Cold start after 5 idle minutes (ADR-0021)" pass "${seconds} s"
  else
    record_check production "Cold start after 5 idle minutes (ADR-0021)" fail "${seconds} s, over ${COLD_START_LIMIT_SECONDS} s"
    reopen ADR-0021 "a daily cron request keeps production warm."
  fi
  note "Leave production without traffic for two weeks, then run the 'later' section."
}

_production_sweep_and_first_owner() {
  local run origins endpoint
  run=$(dispatch_workflow photo-sweep.yml)
  if wait_for_run "$run"; then
    record_check production "Photo sweep against production" pass "run $run"
  else
    record_check production "Photo sweep against production" fail "run $run"
  fi
  endpoint="$(recall PHOTO_STORE_ENDPOINT)/$(recall PHOTO_STORE_BUCKET_NAME)"
  mapfile -t origins < <(_photo_origins)
  if cors_allows "$endpoint/cors-check" "${origins[0]}" && cors_allows "$endpoint/cors-check" "${origins[1]/\*/1}" &&
    ! cors_allows "$endpoint/cors-check" "https://example.com"; then
    record_check production "Photo bucket CORS" pass "GET allowed from ${origins[*]} only"
  else
    record_check production "Photo bucket CORS" fail "the preflight from ${origins[*]} is refused, or a foreign origin is allowed"
  fi
  say "Register the first Owner with the bootstrap code from your password manager:"
  open_url "$(recall PUBLIC_BASE_URL)"
  if confirm "Are you signed in as the first Owner?"; then
    record_check production "First Owner registered" pass "confirmed by the owner"
  else
    record_check production "First Owner registered" fail "not registered"
  fi
}
