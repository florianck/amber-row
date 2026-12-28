# shellcheck shell=bash
# The check of ADR-0021 that needs time: cold start after two idle weeks.

register_section later "Checks that need time (results go to #62)" 1 gh jq curl node npx
IDLE_SECONDS_FOR_COLD_START=$((14 * 24 * 3600))

section_later() {
  stage "Cold start after two idle weeks"
  ensure_github_login
  _later_cold_start
  finish_section later
  post_checks later 62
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
