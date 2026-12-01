# shellcheck shell=bash
# Owner ticket #64: a preview per pull request on its own Neon branch.

register_section previews "PR previews" 5 gh jq curl node npx base64
PREVIEWS_OWNS=(NEON_API_KEY NEON_PROJECT_ID NEON_DATABASE_NAME NEON_ROLE_NAME PREVIEW_ALIAS_PREFIX)
mapfile -t PREVIEWS_SET_BY_THE_WORKFLOW < <(jq -r '.setPerDeployment[]' "$PREVIEW_SETTINGS")
HANDLED_SETTINGS+=("${PREVIEWS_OWNS[@]}" "${PREVIEWS_SET_BY_THE_WORKFLOW[@]}")
PREVIEW_BRANCHES_AT_ONCE=8
PREVIEW_NEON_KEY_NAME=amber-row-previews

section_previews() {
  stage "GitHub environment 'preview'"
  ensure_github_login
  ensure_vercel_login
  ensure_neon_api_key
  _previews_github_environment

  stage "Vercel Preview settings"
  _previews_vercel_settings

  stage "A test pull request gets a preview"
  _previews_test_pull_request

  stage "Closing the pull request removes the preview"
  _previews_close_test_pull_request

  stage "Verification"
  note "Neon Free has 10 branches: production, restore rehearsals and about $PREVIEW_BRANCHES_AT_ONCE previews at a time."
  record_check previews "Neon branch limit noted" pass "about $PREVIEW_BRANCHES_AT_ONCE previews at a time"
  [[ -n "$(recall PREVIEWS_STARTED_AT || true)" ]] || remember PREVIEWS_STARTED_AT "$(date +%s)"
  finish_section previews
  post_checks previews 64
}

_previews_github_environment() {
  jq -n '{ deployment_branch_policy: null }' | github environments/preview --method PUT --input - >/dev/null
  say "The preview environment has no protection rules: every pull request branch deploys to it."
  put_github_variable preview VERCEL_ORG_ID "$(recall VERCEL_ORG_ID)"
  put_github_variable preview VERCEL_PROJECT_ID "$(recall VERCEL_PROJECT_ID)"
  put_github_variable preview NEON_PROJECT_ID "$(recall NEON_PROJECT_ID)"
  put_github_variable preview NEON_DATABASE_NAME "$(recall NEON_DATABASE_NAME)"
  put_github_variable preview NEON_ROLE_NAME "$(recall NEON_ROLE_NAME)"
  put_github_variable preview PHOTO_STORE_BUCKET "$(recall PHOTO_STORE_BUCKET_NAME)"
  put_github_variable preview PREVIEW_ALIAS_PREFIX "$(recall VERCEL_PROJECT_NAME)"
  if ! github_names preview | grep -qxF VERCEL_TOKEN || confirm "VERCEL_TOKEN is set for previews already. Replace it?"; then
    say "Vercel has no token for one project only: this one can do on your Hobby account what you can."
    say "Only the preview workflow's own tooling from main uses it, never a pull request's code (ADR-0016)."
    open_url "https://vercel.com/account/settings/tokens"
    step "Create Token → name amber-row-previews, scope your Hobby account, expiry 90 days → Create → copy."
    note "When it expires, previews fail; create a new one and run this section again. Delete the old one there."
    ask_secret_into "Paste the Vercel token for previews:" "put_github_secret preview VERCEL_TOKEN"
  fi
  if ! github_names preview | grep -qxF NEON_API_KEY || confirm "NEON_API_KEY is set for previews already. Replace it?"; then
    put_preview_neon_api_key
  fi
  { github_names preview; github_names repository; } |
    require_settings previews "$PREVIEW_SETTINGS" github-environment-secret "${PREVIEWS_OWNS[@]}" VERCEL_TOKEN
  { github_names preview; github_names repository; } |
    require_settings previews "$PREVIEW_SETTINGS" github-environment-variable "${PREVIEWS_OWNS[@]}" VERCEL_ORG_ID VERCEL_PROJECT_ID PHOTO_STORE_BUCKET
}

# put_preview_neon_api_key gives previews a Neon API key that reaches only this project, and revokes the one it replaces.
put_preview_neon_api_key() {
  local project org old
  project=$(recall NEON_PROJECT_ID)
  org=$(neonctl projects get "$project" --output json | jq -r '.org_id // empty')
  if [[ -z "$org" ]]; then
    warn "The Neon project belongs to no organization, so Neon cannot scope a key to it."
    open_url "https://console.neon.tech/app/settings/api-keys"
    step "Create new API key → name $PREVIEW_NEON_KEY_NAME → copy. It creates and deletes the preview branches."
    ask_secret_into "Paste the Neon API key for previews:" "put_github_secret preview NEON_API_KEY"
    return 0
  fi
  old=$(neonctl api-keys list --org-id "$org" --output json | jq -r --arg name "$PREVIEW_NEON_KEY_NAME" '.[] | select(.name == $name) | .id')
  neonctl api-keys create --name "$PREVIEW_NEON_KEY_NAME" --project-id "$project" --output json | jq -j .key |
    put_github_secret preview NEON_API_KEY
  for id in $old; do
    neonctl api-keys revoke "$id" --org-id "$org" >/dev/null
    note "Revoked the Neon API key $id it replaces."
  done
}

turn_off_vercel_authentication() { vercel project protection disable "$1" --sso >/dev/null; }

_previews_vercel_settings() {
  put_vercel_value preview PORT 8080
  if ! vercel_names preview | grep -qxF Auth__BootstrapCode || confirm "The preview bootstrap code is set already. Replace it?"; then
    say "Previews get their own bootstrap code. Create another one in your password manager"
    say "('Amber Row preview bootstrap code') and paste it here."
    ask_secret_into "Paste the preview bootstrap code:" "put_vercel_secret preview Auth__BootstrapCode"
  fi
  say "Previews may use a Claude key from a workspace with a low spend limit, or none: then Autofill fails gracefully."
  if confirm "Give previews a Claude key?"; then
    open_url "https://console.anthropic.com/settings/workspaces"
    step "Create workspace amber-row-previews with a low monthly spend limit → API keys → Create key → copy."
    ask_secret_into "Paste the preview Claude key:" "put_vercel_secret preview Anthropic__ApiKey"
    put_vercel_value preview Anthropic__Model "$(recall CLAUDE_MODEL || echo "$DEFAULT_CLAUDE_MODEL")"
  fi
  note "The preview workflow sets the Autofill Budget of 10 and the per-preview settings itself."
  vercel_names preview | require_settings previews "$PREVIEW_SETTINGS" vercel-preview PORT Auth__BootstrapCode
}

_previews_test_pull_request() {
  local branch main_sha number run host project
  branch="setup/preview-check-$(date +%Y%m%d%H%M)"
  main_sha=$(github git/ref/heads/main | jq -r .object.sha)
  github git/refs --method POST -f "ref=refs/heads/$branch" -f "sha=$main_sha" >/dev/null
  github "contents/tools/setup-wizard/preview-check.txt" --method PUT -f "branch=$branch" \
    -f "message=chore: check the preview workflow" -f "content=$(printf 'Preview check\n' | base64)" >/dev/null
  number=$(github pulls --method POST -f "title=chore: check the preview workflow" -f "head=$branch" -f base=main \
    -f "body=Opened by the setup wizard to check PR previews. Never merge it; the wizard closes it." | jq -r .number)
  remember PREVIEW_CHECK_PULL_REQUEST "$number"
  remember PREVIEW_CHECK_BRANCH "$branch"
  say "Opened #$number. Waiting for its preview…"
  run=$(_previews_run "$branch" 1)
  project=$(recall VERCEL_PROJECT_NAME)
  host=$(preview_name host "$project" "$number")
  if wait_for_run "$run" && github "issues/$number/comments" | jq -e --arg host "$host" 'any(.[]; .body | contains($host))' >/dev/null; then
    record_check previews "Preview deployed and commented" pass "https://$host"
  else
    record_check previews "Preview deployed and commented" fail "run $run, no comment naming $host"
    return 0
  fi
  _previews_bucket_cors "$number" "https://$host"
  if ! answers_without_login "https://$host"; then
    say "Vercel Authentication protects previews by default: a phone without a Vercel login gets a login page."
    say "Turned off, previews rely on the app's own sign-in, like production (ADR-0016)."
    confirm "Turn Vercel Authentication off for the project $project?" && turn_off_vercel_authentication "$project"
  fi
  if answers_without_login "https://$host"; then
    record_check previews "Preview answers without a Vercel login" pass "https://$host/api/status answers 200"
  else
    record_check previews "Preview answers without a Vercel login" fail "https://$host/api/status does not answer 200"
  fi
  say "Open https://$host on your phone, register with the preview bootstrap code and add a Bottle with a photo."
  if confirm "Does the preview work on your phone?"; then
    record_check previews "Preview works on a phone" pass "confirmed by the owner"
  else
    record_check previews "Preview works on a phone" fail "not working on the phone"
  fi
}

# _previews_run BRANCH MINIMUM waits until the branch has that many Preview workflow runs and prints the newest one.
_previews_run() {
  local runs
  while runs=$(github "actions/workflows/preview.yml/runs?branch=$1&per_page=10") && (($(jq '.workflow_runs | length' <<<"$runs") < $2)); do
    sleep "$WAIT_SECONDS"
  done
  jq -r '.workflow_runs[0].id' <<<"$runs"
}

preview_branch_id() {
  neonctl branches list --project-id "$(recall NEON_PROJECT_ID)" --output json | neon_items branches |
    jq -r --arg name "$(preview_name branch "$(recall VERCEL_PROJECT_NAME || true)" "$1")" '.[] | select(.name == $name) | .id'
}

_previews_bucket_cors() {
  local branch endpoint
  branch=$(preview_branch_id "$1")
  endpoint=$(neon_api GET "/projects/$(recall NEON_PROJECT_ID)/branches/$branch/storage" | jq -r .s3_endpoint)
  if cors_allows "${endpoint%/}/$(recall PHOTO_STORE_BUCKET_NAME)/cors-check" "$2"; then
    record_check previews "Preview photo bucket CORS" pass "the branched bucket allows GET from $2"
  else
    record_check previews "Preview photo bucket CORS" fail "the branched bucket refuses $2"
  fi
}

_previews_close_test_pull_request() {
  local number branch run
  number=$(recall PREVIEW_CHECK_PULL_REQUEST)
  branch=$(recall PREVIEW_CHECK_BRANCH)
  github "pulls/$number" --method PATCH -f state=closed >/dev/null
  run=$(_previews_run "$branch" 2)
  wait_for_run "$run" || true
  if [[ -z "$(preview_branch_id "$number")" && "$(step_conclusion "$run" preview.yml remove preview)" == "success" ]]; then
    record_check previews "Closing deletes the Neon branch and prunes its images" pass "run $run"
  else
    record_check previews "Closing deletes the Neon branch and prunes its images" fail "run $run; the Neon branch of #$number is still there or the step failed"
  fi
  github "git/refs/heads/$branch" --method DELETE >/dev/null || true
}
