# shellcheck shell=bash
# The checks of ADR-0021 that need time: image pruning after more deploys, storage after a week, cold start after two idle weeks.

register_section later "Checks that need time (results go to #62)" 3 gh jq curl node npx
IDLE_SECONDS_FOR_COLD_START=$((14 * 24 * 3600))
SECONDS_BEFORE_STORAGE_CHECK=$((7 * 24 * 3600))

section_later() {
  stage "Image pruning on later deploys"
  ensure_github_login
  ensure_vercel_login
  if [[ "$(check_result production "VCR images listed and deleted on Hobby (ADR-0021)")" != "pass" ]]; then
    image_pruning_check
  fi
  if [[ "$(check_result production "Deleting a superseded image keeps its deployment working (ADR-0021)")" != "pass" ]]; then
    superseded_deployment_check
  fi

  stage "Image storage after a week of previews"
  _later_storage

  stage "Cold start after two idle weeks"
  _later_cold_start
  finish_section later
  post_checks later 62
}

_later_storage() {
  local since label="50-image cap and image storage accounting (ADR-0021)"
  since=$(recall PREVIEWS_STARTED_AT || true)
  if [[ -z "$since" ]] || (($(date +%s) - since < SECONDS_BEFORE_STORAGE_CHECK)); then
    record_check later "$label" pending "due a week after the previews section"
    return 0
  fi
  say "Read whether the container images count against storage, and whether anything is charged."
  open_url "https://vercel.com/dashboard/usage"
  if confirm "Is the usage free of charges for image or deployment storage?"; then
    record_check later "$label" pass "no storage charges after a week of previews"
  else
    record_check later "$label" fail "image storage is charged"
    reopen ADR-0002 "the hosting must stay free."
  fi
}

_later_cold_start() {
  local checked seconds label="Cold start after two idle weeks (ADR-0021)"
  checked=$(recall COLD_START_CHECKED_AT || true)
  if [[ -z "$checked" ]] || (($(date +%s) - checked < IDLE_SECONDS_FOR_COLD_START)); then
    record_check later "$label" pending "due two weeks after the first cold start check, with no traffic in between"
    return 0
  fi
  if ! confirm "Did production get no traffic for the last two weeks?"; then
    record_check later "$label" pending "production had traffic; leave it idle for two weeks and run this section again"
    return 0
  fi
  if ! seconds=$(seconds_to_answer "$(recall PUBLIC_BASE_URL)"); then
    record_check later "$label" fail "production's status endpoint did not answer; see above"
    return 0
  fi
  if within_seconds "$seconds" "$COLD_START_LIMIT_SECONDS"; then
    record_check later "$label" pass "${seconds} s"
  else
    record_check later "$label" fail "${seconds} s, over ${COLD_START_LIMIT_SECONDS} s"
    reopen ADR-0021 "a daily cron request keeps production warm."
  fi
}
