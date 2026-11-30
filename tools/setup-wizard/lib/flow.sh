# shellcheck shell=bash
# Steps several sections share.

start_wizard() {
  TOTAL_STAGES=$2
  banner "$1"
}

ensure_github_login() {
  gh auth status >/dev/null 2>&1 || gh auth login --web --git-protocol https
  if [[ "$(gh api "repos/$REPOSITORY" | jq -r .permissions.admin)" != "true" ]]; then
    warn "$(me) is not an admin of $REPOSITORY. Sign in as the owner: gh auth login"
    return 1
  fi
  note "GitHub: signed in as $(me)"
}

ensure_vercel_login() {
  vercel whoami >/dev/null 2>&1 || vercel login
  note "Vercel: signed in as $(vercel whoami 2>/dev/null)"
  VERCEL_ORG_ID=$(recall VERCEL_ORG_ID || true)
  VERCEL_PROJECT_ID=$(recall VERCEL_PROJECT_ID || true)
  [[ -z "$VERCEL_PROJECT_ID" ]] || export VERCEL_ORG_ID VERCEL_PROJECT_ID
}

# The Neon API key is asked once per run and kept in this process only; neonctl reads it from the environment too.
ensure_neon_api_key() {
  [[ -n "${NEON_API_KEY:-}" ]] && return 0
  say "The wizard needs a Neon API key for this run. It is never saved."
  step "Neon Console → your avatar → Account settings → API keys → Create new API key (name: amber-row-wizard)."
  step "Revoke it there when the wizard is finished."
  open_url "https://console.neon.tech/app/settings/api-keys"
  while [[ -z "${NEON_API_KEY:-}" ]]; do ask_secret NEON_API_KEY "Paste the Neon API key:"; done
  export NEON_API_KEY
}

# ask_with_default KEY DEFAULT "Prompt" offers the last answer, or DEFAULT the first time, and remembers the answer.
ask_with_default() {
  [[ -n "$(recall "$1" || true)" ]] || remember "$1" "$2"
  ask "$1" "$3"
  [[ -n "${!1}" ]] || printf -v "$1" '%s' "$2"
  remember "$1" "${!1}"
}

# names_set | require_settings SECTION FILE LOCATION OWNED... records whether every required setting the section owns is set.
require_settings() {
  local section="$1" file="$2" location="$3" missing
  shift 3
  missing=$(missing_settings "$file" "$location" | { grep -xF "${@/#/-e}" || true; } | tr '\n' ' ')
  if [[ -z "$missing" ]]; then
    record_check "$section" "Settings in $location" pass "every required setting is set"
  else
    record_check "$section" "Settings in $location" fail "missing: $missing"
  fi
}

# redeploy_production re-runs the deploy job of the newest CI run on main, so Vercel picks up changed settings.
redeploy_production() {
  local run job
  run=$(latest_green_main_run ci.yml)
  job=$(deploy_job)
  say "Re-running '$job' of CI run $run, so the new settings take effect."
  rerun_job "$run" "$job"
}

post_checks() {
  local section="$1" issue="$2" body
  printf '\n'
  check_table "$section" | sed 's/^/  /'
  printf '\n'
  if confirm "Post these results as a comment on #$issue?"; then
    body="Setup wizard, section \`$section\`, $(date -u +%Y-%m-%d):"$'\n\n'"$(check_table "$section")"
    jq -n --arg body "$body" '{ body: $body }' | github "issues/$issue/comments" --method POST --input - >/dev/null
    note "posted to https://github.com/$REPOSITORY/issues/$issue"
  fi
}

wait_until() {
  local due="$1" what="$2" now
  while now=$(date +%s) && ((now < due)); do
    printf '\r  %s… %s in %ss %s' "$DIM" "$what" "$((due - now))" "$RESET"
    sleep 5
  done
  printf '\n'
}
