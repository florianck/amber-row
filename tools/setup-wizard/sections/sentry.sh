# shellcheck shell=bash
# Owner ticket #66: error reporting for the backend and the PWA in Sentry's EU region (ADR-0016).

register_section sentry "Sentry" 6 gh jq curl vercel docker
SENTRY_OWNS=(Sentry__Dsn Sentry__Environment SENTRY_AUTH_TOKEN SENTRY_ORG SENTRY_PROJECT)
HANDLED_SETTINGS+=("${SENTRY_OWNS[@]}")
SENTRY_CHECK_IMAGE=amber-row-sentry-check

section_sentry() {
  stage "Sentry account without a card"
  ensure_github_login
  ensure_vercel_login
  _sentry_account || return 1

  stage "Sentry project and alerts"
  _sentry_project

  stage "Source map upload token"
  open_url "https://sentry.io/settings/auth-tokens/"
  step "Settings → Developer Settings → Organization Tokens → Create New Token → name amber-row-deploy → copy."
  ask_secret_into "Paste the Sentry organization token:" "put_github_secret production SENTRY_AUTH_TOKEN"
  ask SENTRY_ORG "Organization slug (Settings → General Settings):"
  ask SENTRY_PROJECT "Project slug:"
  remember SENTRY_ORG "$SENTRY_ORG"
  remember SENTRY_PROJECT "$SENTRY_PROJECT"
  put_github_variable production SENTRY_ORG "$SENTRY_ORG"
  put_github_variable production SENTRY_PROJECT "$SENTRY_PROJECT"

  stage "Redeploy with Sentry"
  _sentry_redeploy

  stage "Test errors from the PWA and the backend"
  _sentry_test_errors

  stage "Verification"
  finish_section sentry
  post_checks sentry 66
}

_sentry_account() {
  say "Sign up on the free Developer plan and choose the data storage location European Union (Germany)."
  open_url "https://sentry.io/signup/"
  pause "Signed up?"
  if confirm "Did Sentry ask for a credit card at any point?"; then
    record_check sentry "Sentry Developer plan without a card (ADR-0016)" fail "Sentry asked for a card"
    reopen ADR-0016 "Sentry needs a card. Stop here: no error reporting until the decision is made again."
    return 1
  fi
  record_check sentry "Sentry Developer plan without a card (ADR-0016)" pass "no card asked"
}

_sentry_project() {
  say "The backend and the PWA report to one project: the app hands the backend's DSN to the PWA."
  step "Projects → Create Project → platform ASP.NET Core → alert frequency 'Alert me on every new issue' → name amber-row."
  step "Settings → Projects → amber-row → Client Keys (DSN) → copy the DSN."
  open_url "https://sentry.io/organizations/new/projects/new/"
  ask SENTRY_DSN "Paste the DSN:"
  while ! sentry_dsn_in_eu "$SENTRY_DSN"; do
    warn "That DSN is not in the EU (Germany) region (its host must end in ingest.de.sentry.io, ADR-0016)."
    ask SENTRY_DSN "Paste the DSN of the project in the EU organization:"
  done
  remember SENTRY_DSN "$SENTRY_DSN"
  record_check sentry "Sentry in the EU (Germany) region" pass "the DSN's host is in ingest.de.sentry.io"
  put_vercel_value production Sentry__Dsn "$SENTRY_DSN"
  put_vercel_value production Sentry__Environment production
  if [[ -f "$PREVIEW_SETTINGS" ]] && settings_at "$PREVIEW_SETTINGS" vercel-preview | grep -qxF Sentry__Dsn && confirm "Report errors from previews too?"; then
    put_vercel_value preview Sentry__Dsn "$SENTRY_DSN"
  fi
  if confirm "Does the project alert you by e-mail on every new issue (Alerts → the project's issue alert)?"; then
    record_check sentry "E-mail alert on a new issue" pass "confirmed by the owner"
  else
    record_check sentry "E-mail alert on a new issue" fail "no alert rule"
  fi
}

_sentry_redeploy() {
  local run served
  redeploy_production
  run=$(latest_green_main_run ci.yml)
  if [[ "$(step_conclusion "$run" "$DEPLOY_JOB" "Upload the PWA source maps to Sentry")" == "success" ]]; then
    record_check sentry "PWA source maps uploaded" pass "run $run"
  else
    record_check sentry "PWA source maps uploaded" fail "run $run"
  fi
  served=$(curl --silent --show-error "$(recall PUBLIC_BASE_URL)/api/error-reporting" | jq -r '.dsn // empty')
  if [[ "$served" == "$(recall SENTRY_DSN)" ]]; then
    record_check sentry "Production reports to Sentry" pass "/api/error-reporting hands out the DSN"
  else
    record_check sentry "Production reports to Sentry" fail "/api/error-reporting hands out '${served}'"
  fi
}

_sentry_test_errors() {
  say "PWA: open production, then the browser's developer console, and run:"
  printf '    %s\n' 'setTimeout(() => { throw new Error("Amber Row Sentry check (PWA)") })'
  open_url "$(recall PUBLIC_BASE_URL)/?sentry-check=pii"
  say "Backend: the wizard builds the app image and starts it with the DSN but no database, then calls /api/status."
  say "The failed database connection is an unhandled error. Building takes a few minutes."
  docker build --quiet --tag "$SENTRY_CHECK_IMAGE" "$REPOSITORY_ROOT" >/dev/null
  local container port
  container=$(docker run --detach --rm --publish 127.0.0.1::8080 --env PORT=8080 \
    --env "Sentry__Dsn=$(recall SENTRY_DSN)" --env Sentry__Environment=sentry-check \
    --env "ConnectionStrings__AmberRow=Host=127.0.0.1;Port=1;Database=none;Username=none;Password=none;Timeout=2" "$SENTRY_CHECK_IMAGE")
  port=$(docker port "$container" 8080/tcp | head -n1 | sed 's/.*://')
  sleep 5
  curl --silent --output /dev/null --cookie "session=sentry-check-pii" "http://127.0.0.1:$port/api/status?email=sentry-check-pii@example.com" || true
  sleep 5
  docker stop "$container" >/dev/null
  say "In Sentry → Issues, both errors should show up within a minute."
  open_url "https://sentry.io/issues/"
  step "Open each: no IP address, no cookie, no query string, no e-mail address ('sentry-check-pii' must not appear)."
  if confirm "Did both errors arrive, without any of that?"; then
    record_check sentry "Test errors from the backend and the PWA without PII" pass "confirmed by the owner"
  else
    record_check sentry "Test errors from the backend and the PWA without PII" fail "missing or carrying PII"
  fi
}
